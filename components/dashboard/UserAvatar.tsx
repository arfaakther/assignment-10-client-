import type { AppUser } from "@/lib/auth-client"

// "Rahim Uddin" -> "RU", "Rahim" -> "R", email only -> first letter.
function getInitials(name: string, email: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase()
  }
  if (words.length === 1) {
    return words[0][0].toUpperCase()
  }
  return email.trim().charAt(0).toUpperCase() || "?"
}

// Shows the user's uploaded profile image when available,
// otherwise a navy circle with their initials.
// (Same logic as the Navbar avatar — kept separate here because the
// public Navbar must not be modified in this step.)
export function UserAvatar({
  user,
  className = "h-9 w-9 text-sm",
}: {
  user: AppUser
  className?: string
}) {
  if (user.image && user.image.trim()) {
    return (
      // Plain <img> so any avatar URL (Google, backend uploads) works
      // without extra next.config image-domain settings.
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
