import type { AdminUser } from "@/lib/admin-api"

// "Rahim Uddin" -> "RU", "Rahim" -> "R", email only -> first letter.
function getInitials(name?: string, email?: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase()
  }
  if (words.length === 1) {
    return words[0][0].toUpperCase()
  }
  return (email ?? "").trim().charAt(0).toUpperCase() || "?"
}

// Avatar for admin tables/lists: profile image when available,
// otherwise a navy circle with initials. Accepts the admin API's
// user shape, where profile fields may be missing.
export function AdminUserAvatar({
  user,
  className = "h-10 w-10 text-sm",
}: {
  user: AdminUser
  className?: string
}) {
  if (user.image && user.image.trim()) {
    return (
      // Plain <img> so any avatar URL works without image-domain config.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.image}
        alt=""
        className={`${className} rounded-full object-cover`}
      />
    )
  }
  return (
    <span
      className={`${className} flex items-center justify-center rounded-full bg-[#25324A] font-bold text-white`}
      aria-hidden="true"
    >
      {getInitials(user.name, user.email)}
    </span>
  )
}
