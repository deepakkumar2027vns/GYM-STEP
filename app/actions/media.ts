"use server"

import { and, eq } from "drizzle-orm"
import { canWatchLesson, isDerivedUrl } from "@/lib/access"
import { getUser, requireTrainer, requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { lessons, programs } from "@/lib/db/schema"
import { fileUrl, signUrl, uploadAuth } from "@/lib/imagekit"
import { getProgram, ownsProgram } from "@/lib/queries"
import { isUuid } from "@/lib/utils"

const uploadLimits = {
  avatar: { mimeTypes: ["image/jpeg", "image/png"], maxBytes: 5 * 2 ** 20, isPrivateFile: false },
  cover: { mimeTypes: ["image/jpeg", "image/png"], maxBytes: 5 * 2 ** 20, isPrivateFile: false },
  lesson: { mimeTypes: ["video/mp4", "video/quicktime"], maxBytes: 100 * 2 ** 20, isPrivateFile: true },
} as const

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
}

// Issue a narrowly scoped ImageKit Upload API v2 JWT for one allowed asset and destination.
export async function getUploadAuth(folder: string, mimeType: string, size: number) {
  await requireUser()
  if (typeof folder !== "string" || typeof mimeType !== "string") throw new Error("Upload details are invalid")
  let scope: (typeof uploadLimits)[keyof typeof uploadLimits]

  if (folder === "/avatars") {
    scope = uploadLimits.avatar
  } else {
    const cover = /^\/covers\/([^/]+)$/.exec(folder)
    const lesson = /^\/lessons\/([^/]+)$/.exec(folder)
    const programId = cover?.[1] ?? lesson?.[1]
    if (!programId || !isUuid(programId)) throw new Error("Upload destination is invalid")

    const trainer = await requireTrainer()
    if (cover) {
      const [owned] = await db
        .select({ id: programs.id })
        .from(programs)
        .where(and(eq(programs.id, programId), eq(programs.trainerId, trainer.userId)))
        .limit(1)
      if (!owned) throw new Error("Program not found")
      scope = uploadLimits.cover
    } else {
      const [ownedLesson] = await db
        .select({ id: lessons.id })
        .from(lessons)
        .innerJoin(programs, eq(programs.id, lessons.programId))
        .where(and(eq(lessons.programId, programId), eq(programs.trainerId, trainer.userId)))
        .limit(1)
      if (!ownedLesson) throw new Error("Lesson not found")
      scope = uploadLimits.lesson
    }
  }

  const mimeTypes: readonly string[] = scope.mimeTypes
  if (!mimeTypes.includes(mimeType) || !Number.isSafeInteger(size) || size < 1 || size > scope.maxBytes) {
    throw new Error("That file type or size isn't supported")
  }

  return uploadAuth({ folder, mimeType, ...scope, extension: extensions[mimeType] })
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
