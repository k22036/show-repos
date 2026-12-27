import { z } from "zod";

// GitHub also exposes managed users with underscores and App bot logins.
export const ownerLoginSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(/^[a-z\d_-]+(?:\[bot\])?$/i);
