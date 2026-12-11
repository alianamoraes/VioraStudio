import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    url: text("url").notNull(),
    platform: text("platform").notNull().default("youtube"),
    videoId: text("video_id").notNull(),
    ownerToken: text("owner_token"),
    title: text("title").notNull(),
    author: text("author"),
    thumbnail: text("thumbnail"),
    duration: integer("duration"),
    mode: text("mode").notNull(),
    format: text("format").notNull(),
    quality: text("quality").notNull(),
    fit: text("fit"),
    trimStart: integer("trim_start"),
    filename: text("filename").notNull(),
    status: text("status").notNull().default("queued"),
    progress: integer("progress").notNull().default(0),
    stage: text("stage"),
    filePath: text("file_path"),
    fileSize: bigint("file_size", { mode: "number" }),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("jobs_owner_idx").on(table.ownerToken)]
);

export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;