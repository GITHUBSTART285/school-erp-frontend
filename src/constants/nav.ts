import {
  BarChart3,
  BookOpen,
  Briefcase,
  Bus,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Library,
  Settings,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
};

/**
 * Implemented sidebar navigation items.
 *
 * Unimplemented module entries (/expenses, /certificates, /inventory,
 * /gate-pass, /events, /medical) are intentionally omitted until their
 * requirements are confirmed and routes are implemented.
 */
export const navItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Admissions", href: "/admissions", icon: UserPlus },
  { title: "Students", href: "/students", icon: GraduationCap },
  { title: "Parents", href: "/parents", icon: UsersRound },
  { title: "Teachers", href: "/teachers", icon: Users },
  { title: "Academics", href: "/academics", icon: BookOpen },
  { title: "Attendance", href: "/attendance", icon: CalendarCheck },
  { title: "Fees", href: "/fees", icon: Wallet },
  { title: "Exams", href: "/examinations", icon: ClipboardList },
  { title: "Timetable", href: "/timetable", icon: CalendarDays },
  { title: "Homework", href: "/homework", icon: FileText },
  { title: "Library", href: "/library", icon: Library },
  { title: "Transport", href: "/transport", icon: Bus },
  { title: "HR", href: "/hr", icon: Briefcase },
  { title: "Reports", href: "/reports", icon: BarChart3 },
  { title: "Settings", href: "/settings", icon: Settings },
];
