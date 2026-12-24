import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Bus,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  FileText,
  GraduationCap,
  HeartPulse,
  LayoutDashboard,
  Library,
  Package,
  PartyPopper,
  Receipt,
  Settings,
  ShieldCheck,
  UserPlus,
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
  { title: "Admissions", href: "/admissions", icon: UserPlus },
  { title: "Students", href: "/students", icon: GraduationCap, chevron: true },
  { title: "Teachers", href: "/teachers", icon: Users },
  { title: "Academics", href: "/academics", icon: BookOpen, chevron: true },
  { title: "Attendance", href: "/attendance", icon: CalendarCheck },
  { title: "Fees", href: "/fees", icon: Wallet, chevron: true },
  { title: "Expenses", href: "/expenses", icon: Receipt },
  { title: "Exams", href: "/examinations", icon: ClipboardList, chevron: true },
  { title: "Timetable", href: "/timetable", icon: CalendarDays },
  { title: "Homework", href: "/homework", icon: FileText },
  { title: "Certificates", href: "/certificates", icon: Award },
  { title: "Library", href: "/library", icon: Library },
  { title: "Transport", href: "/transport", icon: Bus },
  { title: "Inventory", href: "/inventory", icon: Package },
  { title: "Gate Pass", href: "/gate-pass", icon: ShieldCheck },
  { title: "PTM & Events", href: "/events", icon: PartyPopper },
  { title: "Medical", href: "/medical", icon: HeartPulse },
  { title: "HR", href: "/hr", icon: Briefcase, chevron: true },
  { title: "Reports", href: "/reports", icon: BarChart3, chevron: true },
  { title: "Settings", href: "/settings", icon: Settings },
];