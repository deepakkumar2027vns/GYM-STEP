"use server"

import { eq } from "drizzle-orm"
import { canWatchLesson, isDerivedUrl } from "@/lib/access"
import { getUser, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { lessons } from "@/lib/db/schema"
import { fileUrl, signUrl, uploadAuth } from "@/lib/imagekit"
import { getProgram, ownsProgram } from "@/lib/queries"
import { isUuid } from "@/lib/utils"

// ImageKit v1 signatures don't bind the folder or overwrite behavior. Keep uploads off in production until
// they use scoped Upload API v2 authorization with unique filenames.
export async function getUploadAuth() {
  await requireUser()
  if (process.env.NODE_ENV === "production") {
    throw new Error("Uploads are unavailable until secure ImageKit upload authorization is configured.")
  }
  return uploadAuth()
}

// The video player's signerFn. The lesson decides which file may be signed; `url` is the exact resource the player
// is about to load (the video's HLS manifest, poster, seek thumbnails, subtitles, chapters) and must derive from that
// lesson's own file. null when the viewer may not watch it.
export async function signLessonUrl(lessonId: string, url: string) {
  if (!isUuid(lessonId) || typeof url !== "string") return null
  const [row] = await db.select({ programId: lessons.programId }).from(lessons).where(eq(lessons.id, lessonId))
  const [program, viewer] = await Promise.all([row ? getProgram(row.programId) : null, getUser()])
  const lesson = program?.lessons.find((l) => l.id === lessonId)
  if (!program || !lesson?.videoPath) return null

  const isOwner = viewer?.id === program.trainerId
  // Drafts are visible to their trainer only
  if (!program.published && !isOwner) return null
  const hasPurchase = viewer ? await ownsProgram(viewer.id, program.id) : false
  // Lessons come ordered by position, so the first is the free preview
  if (!canWatchLesson({ isPreview: program.lessons[0].id === lessonId, isOwner, hasPurchase })) return null
  if (!isDerivedUrl(url, fileUrl(lesson.videoPath))) return null

  return signUrl(url, 60 * 60)
}
