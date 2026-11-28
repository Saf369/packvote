import { default as handler } from "./.open-next/worker.js";

export { TripRoom } from "./src/durable-objects/trip-room";

export default {
  fetch: handler.fetch,
} satisfies ExportedHandler<CloudflareEnv>;
