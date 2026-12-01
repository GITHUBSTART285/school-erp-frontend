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
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  chevron?: boolean; // submenu wale modules
};

export const navItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Students", href: "/students", icon: GraduationCap, chevron: true },
  { title: "Teachers", href: "/teachers", icon: Users },
  { title: "Academics", href: "/academics", icon: BookOpen, chevron: true },
  { title: "Attendance", href: "/attendance", icon: CalendarCheck },
  { title: "Fees", href: "/fees", icon: Wallet, chevron: true },
  { title: "Exams", href: "/examinations", icon: ClipboardList, chevron: true },
  { title: "Timetable", href: "/timetable", icon: CalendarDays },
  { title: "Homework", href: "/homework", icon: FileText },
  { title: "Library", href: "/library", icon: Library },
  { title: "Transport", href: "/transport", icon: Bus },
  { title: "HR", href: "/hr", icon: Briefcase, chevron: true },
  { title: "Reports", href: "/reports", icon: BarChart3, chevron: true },
  { title: "Settings", href: "/settings", icon: Settings },
];