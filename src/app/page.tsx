import { redirect } from "next/navigation";

export default function HomePage() {
  // Abhi auth nahi hai, isliye seedha dashboard par bhejte hain.
  // Auth lagne ke baad yahan token check karenge.
  redirect("/dashboard");
}