import "server-only"
import { createHmac, randomUUID } from "node:crypto"

// Server-only: holds the private key, which signs uploads and private-file URLs
const privateKey = process.env.IMAGEKIT_PRIVATE_KEY!
const publicKey = process.env.IMAGEKIT_PUBLIC_KEY!
const endpoint = (process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ?? "").replace(/\/$/, "")

type UploadAuthOptions = {
  folder: string
  mimeType: string
  maxBytes: number
  isPrivateFile: boolean
  extension: string
}

// ImageKit Upload API v2 signs the upload fields into a short-lived JWT. Keep the filename,
// destination, visibility, overwrite behavior, and file checks fixed by the server.
export function uploadAuth({ folder, mimeType, maxBytes, isPrivateFile, extension }: UploadAuthOptions) {
  if (!privateKey || !publicKey) throw new Error("ImageKit uploads are not configured on this deployment")

  const fileName = `${randomUUID()}.${extension}`
  const checks = `"file.mime" IN [${JSON.stringify(mimeType)}] AND "file.size" <= ${maxBytes}`
  const uploadFields = {
    // Upload API V2 uses the multipart field name `fileName` (camelCase) in the JWT too.
    fileName,
    folder,
    // Upload API fields arrive as multipart strings, so the JWT must use the same representation.
    isPrivateFile: String(isPrivateFile),
    useUniqueFileName: "false",
    overwriteFile: "false",
    checks,
  }
  const now = Math.floor(Date.now() / 1000)
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
  const signingInput = [
    encode({ alg: "HS256", typ: "JWT", kid: publicKey }),
    encode({ ...uploadFields, iat: now, exp: now + 30 * 60 }),
  ].join(".")
  const token = `${signingInput}.${createHmac("sha256", privateKey).update(signingInput).digest("base64url")}`

  return { token, fileName, folder, isPrivateFile, useUniqueFileName: false, overwriteFile: false, checks }
}

// A stored file's URL, percent-encoded the same way the video player builds its URLs
export const fileUrl = (path: string) => new URL(endpoint + path).href

// ImageKit's signed-URL scheme: HMAC-SHA1 over everything after "<endpoint>/" (query included) plus the expiry.
// Changing any part of the URL, or using it after `ik-t`, gets a 403.
export function signUrl(url: string, expiresIn: number) {
  // The video player derives subtitle/chapter/thumbnail URLs from the already-signed video URL; re-sign from scratch
  const [path, query = ""] = url.split("?")
  const params = query.split("&").filter((p) => p && !/^ik-[ts]=/.test(p))
  url = params.length ? `${path}?${params.join("&")}` : path
  const expire = Math.floor(Date.now() / 1000) + expiresIn
  const signature = createHmac("sha1", privateKey).update(url.replace(`${endpoint}/`, "") + expire).digest("hex")
  return `${url}${url.includes("?") ? "&" : "?"}ik-t=${expire}&ik-s=${signature}`
}
