import { getAuthToken } from "./auth-client"

// Same Express backend origin pattern used across the project.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"
).replace(/\/+$/, "")

// Mirrors the backend limits (src/modules/uploads/imgbb.service.js):
// the browser only sends the file to OUR backend; the ImgBB API key
// never leaves the server.
export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]

interface UploadResponseEnvelope {
  success?: boolean
  message?: string
  data?: { url?: string }
}

// Read a file as a base64 data URL (what the backend accepts).
function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result)
      } else {
        reject(new Error("Could not read the selected image. Please try again."))
      }
    }
    reader.onerror = () =>
      reject(new Error("Could not read the selected image. Please try again."))
    reader.readAsDataURL(file)
  })
}

/**
 * Upload one image file to ImgBB through our backend and resolve with
 * the hosted direct image URL. The caller saves that URL through the
 * existing crop/batch APIs, exactly like a pasted image link — so the
 * stored `image` field and the existing preview/display are unchanged.
 * Throws an Error with a friendly, displayable message on failure.
 */
export async function uploadImageToImgBB(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(
      "Please choose an image file (PNG, JPEG, GIF, or WebP)."
    )
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error("Image is too large. Please choose an image up to 5 MB.")
  }
  if (file.size === 0) {
    throw new Error("Please choose an image file to upload.")
  }

  const { data: tokenData, error: tokenError } = await getAuthToken()
  if (tokenError || !tokenData?.token) {
    throw new Error("Your session has expired. Please log in again.")
  }

  const imageBase64 = await readFileAsDataURL(file)

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/api/uploads/imgbb`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenData.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        imageBase64,
        name: file.name.replace(/\.[^.]*$/, "").slice(0, 100),
      }),
    })
  } catch {
    throw new Error(
      "Image upload failed. Please check your connection and try again."
    )
  }

  const json = (await response.json().catch(() => null)) as
    | UploadResponseEnvelope
    | null
  const url = json?.data?.url
  if (!response.ok || !json || json.success !== true || !url) {
    throw new Error(
      json?.message || "Image upload failed. Please try again."
    )
  }
  return url
}
