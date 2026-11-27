import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const configured = Boolean(url && key);
const skipReason = configured
  ? false
  : "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to run live Supabase tests";

const clientOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

function client() {
  return createClient(url, key, clientOptions);
}

test(
  "signup creates a profile and a signed-in session can sign in again",
  { skip: skipReason },
  async (t) => {
    const supabase = client();
    const email = `packvote-test-${Date.now()}@example.test`;
    const password = `PackVote-${Date.now()}a1`;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: "PackVote Test User" } },
    });
    assert.ifError(error);
    assert.ok(data.user);

    if (!data.session) {
      t.skip(
        "Email confirmation is enabled; confirm the test user to run the full flow",
      );
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("id", data.user.id)
      .maybeSingle();
    assert.ifError(profileError);
    assert.ok(profile, "auth trigger must create a profile");
    assert.equal(profile.full_name, "PackVote Test User");

    await supabase.auth.signOut();
    assert.equal((await supabase.auth.getSession()).data.session, null);

    const signIn = await supabase.auth.signInWithPassword({ email, password });
    assert.ifError(signIn.error);
    assert.ok(signIn.data.session, "password sign-in must create a session");

    await supabase.auth.signOut();
  },
);

test(
  "anonymous callers cannot read user data or insert trips",
  { skip: skipReason },
  async () => {
    const supabase = client();

    const profiles = await supabase.from("profiles").select("id").limit(1);
    assert.ifError(profiles.error);
    assert.deepEqual(profiles.data, [], "anon must not read profiles");

    const forged = await supabase
      .from("trips")
      .insert({ name: "Unauthorized trip", organizer_id: randomUUID() })
      .select("id")
      .maybeSingle();
    assert.ok(forged.error, "anon must not insert trips with a forged organizer");

    const prompts = await supabase.from("prompts").select("id").limit(1);
    assert.ok(
      prompts.error || prompts.data.length === 0,
      "anon must not read prompt templates",
    );
  },
);

test(
  "authenticated organizer performs real trip CRUD and lifecycle changes",
  { skip: skipReason },
  async (t) => {
    const supabase = client();
    const email = `packvote-trips-${Date.now()}@example.test`;
    const password = `PackVote-${Date.now()}a1`;

    const signUp = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: "PackVote Trip Organizer" } },
    });
    assert.ifError(signUp.error);
    assert.ok(signUp.data.user);

    if (!signUp.data.session) {
      t.skip(
        "Email confirmation is enabled; confirm the test user to run trip CRUD",
      );
      return;
    }

    let tripId = null;
    t.after(async () => {
      if (tripId) {
        await supabase
          .from("trips")
          .delete()
          .eq("id", tripId)
          .eq("organizer_id", signUp.data.user.id);
      }
      await supabase.auth.signOut();
    });

    const fields = {
      organizer_id: signUp.data.user.id,
      name: `Lisbon ${Date.now()}`,
      description: "A real Supabase CRUD test trip",
      starting_location: "London",
      budget_min: 600,
      budget_max: 1500,
      start_date: "2027-06-01",
      end_date: "2027-06-08",
      participant_limit: 8,
      preferred_destinations: ["City break", "Food"],
      additional_requirements: "Vegetarian-friendly options",
      status: "draft",
    };

    const created = await supabase
      .from("trips")
      .insert(fields)
      .select("id, status, preferred_destinations, additional_requirements")
      .single();
    assert.ifError(created.error);
    assert.ok(created.data);
    tripId = created.data.id;
    assert.equal(created.data.status, "draft");
    assert.deepEqual(created.data.preferred_destinations, ["City break", "Food"]);

    const read = await supabase
      .from("trips")
      .select("id, name, budget_min, budget_max")
      .eq("id", tripId)
      .eq("organizer_id", signUp.data.user.id)
      .maybeSingle();
    assert.ifError(read.error);
    assert.equal(read.data.name, fields.name);
    assert.equal(Number(read.data.budget_min), 600);

    const updated = await supabase
      .from("trips")
      .update({ name: `${fields.name} updated`, budget_max: 1800 })
      .eq("id", tripId)
      .select("name, budget_max")
      .maybeSingle();
    assert.ifError(updated.error);
    assert.equal(updated.data.name, `${fields.name} updated`);
    assert.equal(Number(updated.data.budget_max), 1800);

    const validTransition = await supabase
      .from("trips")
      .update({ status: "collecting" })
      .eq("id", tripId)
      .select("status")
      .maybeSingle();
    assert.ifError(validTransition.error);
    assert.equal(validTransition.data.status, "collecting");

    const invalidTransition = await supabase
      .from("trips")
      .update({ status: "completed" })
      .eq("id", tripId)
      .select("status")
      .maybeSingle();
    assert.ok(invalidTransition.error, "invalid transition must be rejected");

    const archived = await supabase
      .from("trips")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", tripId)
      .select("archived_at")
      .maybeSingle();
    assert.ifError(archived.error);
    assert.ok(archived.data.archived_at);

    const blockedWhileArchived = await supabase
      .from("trips")
      .update({ status: "analyzing" })
      .eq("id", tripId)
      .select("status")
      .maybeSingle();
    assert.ok(blockedWhileArchived.error, "archived trip status must be locked");

    const restored = await supabase
      .from("trips")
      .update({ archived_at: null })
      .eq("id", tripId)
      .select("archived_at")
      .maybeSingle();
    assert.ifError(restored.error);
    assert.equal(restored.data.archived_at, null);

    const other = client();
    const otherEmail = `packvote-other-${Date.now()}@example.test`;
    const otherPassword = `PackVote-${Date.now()}b1`;
    const otherSignUp = await other.auth.signUp({
      email: otherEmail,
      password: otherPassword,
      options: { data: { full_name: "PackVote Other Organizer" } },
    });
    assert.ifError(otherSignUp.error);

    if (otherSignUp.data.session) {
      const otherRead = await other
        .from("trips")
        .select("id")
        .eq("id", tripId);
      assert.ifError(otherRead.error);
      assert.deepEqual(otherRead.data, []);

      const otherUpdate = await other
        .from("trips")
        .update({ name: "Not allowed" })
        .eq("id", tripId)
        .select("id");
      assert.ifError(otherUpdate.error);
      assert.deepEqual(otherUpdate.data, []);

      const otherDelete = await other
        .from("trips")
        .delete()
        .eq("id", tripId)
        .select("id");
      assert.ifError(otherDelete.error);
      assert.deepEqual(otherDelete.data, []);
      await other.auth.signOut();
    }

    const removed = await supabase
      .from("trips")
      .delete()
      .eq("id", tripId)
      .eq("organizer_id", signUp.data.user.id)
      .select("id");
    assert.ifError(removed.error);
    assert.equal(removed.data?.length, 1);
    tripId = null;
  },
);

test(
  "participant token permission matrix",
  {
    skip: "Run supabase/tests/rls_permissions.sql in the Supabase SQL editor; it needs temporary auth users",
  },
  () => {},
);
