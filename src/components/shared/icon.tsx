import {
  Banknote, Bell, BookOpen, Brain, Building2, CalendarDays, Camera, ChartNoAxesColumn, CheckCheck,
  CirclePlay, CircleUser, Drama, Eye, Footprints, GraduationCap, History, House, IndianRupee,
  LayoutDashboard, Megaphone, MessagesSquare, Mic, Music, NotebookPen, Package, Palette, PiggyBank,
  Receipt, ScrollText, Send, Settings, ShieldCheck, SlidersHorizontal, Trophy, UserCog, Users, Wallet,
  Warehouse, Circle, type LucideIcon, type LucideProps,
} from "lucide-react";

// Explicit map (keeps the bundle small) of icon names used in routes and club fixtures.
const ICONS: Record<string, LucideIcon> = {
  Banknote, Bell, BookOpen, Brain, Building2, CalendarDays, Camera, ChartNoAxesColumn, CheckCheck,
  CircleUser, Drama, Eye, Footprints, GraduationCap, History, House, IndianRupee, LayoutDashboard,
  Megaphone, MessagesSquare, Mic, Music, NotebookPen, Package, Palette, PiggyBank, PlayCircle: CirclePlay,
  Receipt, ScrollText, Send, Settings, ShieldCheck, SlidersHorizontal, Trophy, UserCog, Users, Wallet,
  Warehouse,
};

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Circle;
  return <C {...props} />;
}
