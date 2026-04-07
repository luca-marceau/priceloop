import { redirect } from 'next/navigation'

// Redirect old /landing URL to root
export default function LandingRedirect() {
  redirect('/')
}
