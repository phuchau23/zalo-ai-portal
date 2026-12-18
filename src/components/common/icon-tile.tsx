import { useId, useMemo } from "react";
import {
  Activity,
  BadgeCheck,
  Banknote,
  BarChart3,
  Bed,
  BedDouble,
  Bell,
  BellRing,
  BookAlert,
  BookDashed,
  BookOpen,
  BookOpenCheck,
  BookOpenText,
  BookText,
  Bot,
  Boxes,
  Building,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarCheck2,
  CalendarClock,
  CalendarCog,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  CalendarRange,
  CalendarX,
  CalendarX2,
  ChartBar,
  ChartColumnBig,
  ChartLine,
  CircleAlert,
  CircleCheck,
  CircleCheckBig,
  CircleDollarSign,
  CirclePause,
  CircleX,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Clock3,
  Clock4,
  Cog,
  Coins,
  Contact,
  CreditCard,
  Crown,
  Database,
  DatabaseZap,
  File,
  FileSpreadsheet,
  FileStack,
  FileText,
  FileType2,
  FileUp,
  Files,
  Flame,
  HandCoins,
  HandHeart,
  Headset,
  Heart,
  HeartHandshake,
  History,
  Hourglass,
  IdCard,
  Inbox,
  Info,
  Key,
  KeyRound,
  Landmark,
  Layers,
  Library,
  ListChecks,
  Lock,
  LockOpen,
  Mail,
  MapPin,
  Medal,
  Megaphone,
  MessageCircle,
  MessageCircleHeart,
  MessageCircleMore,
  MessageCircleQuestion,
  MessageSquare,
  MessageSquareQuote,
  MessageSquareText,
  MessagesSquare,
  NotebookPen,
  OctagonAlert,
  Package,
  PackageCheck,
  PackageOpen,
  PackagePlus,
  PackageX,
  PiggyBank,
  Receipt,
  ReceiptText,
  ScrollText,
  Search,
  SearchX,
  Send,
  ServerCog,
  Settings,
  Settings2,
  Sheet,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  SlidersHorizontal,
  SlidersVertical,
  Smartphone,
  Store,
  Table2,
  Tag,
  Tags,
  Ticket,
  TicketPercent,
  Timer,
  TimerOff,
  TimerReset,
  TrendingUp,
  TriangleAlert,
  Trophy,
  User,
  UserCheck,
  UserCog,
  UserMinus,
  UserPlus,
  UserRound,
  UserRoundCheck,
  UserRoundCog,
  UserRoundMinus,
  UserRoundPlus,
  UserRoundX,
  UserX,
  Users,
  UsersRound,
  Wallet,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ART_SHADOW, GEM_GLYPH_BOX, arts, gemBody, scopeIds, type ArtKey, type ArtTone } from "./art-icons";

export type Tone = ArtTone;

/**
 * Biểu tượng Lucide → hình minh hoạ cùng nghĩa (art-icons.ts). Biểu tượng chưa có hình riêng vẽ khối dự phòng theo tông
 * (gemBody) với biểu tượng trắng đè lên — trang mới không cần đợi vẽ thêm hình. Lucide gộp tên cũ/mới vào cùng một
 * component (BarChart3 === ChartColumn) nên mỗi cặp chỉ cần khai một lần.
 */
const artGroups: [ArtKey, LucideIcon[]][] = [
  ["calendar", [CalendarDays, CalendarClock, CalendarCog, CalendarRange, Calendar, CalendarPlus]],
  ["calendar-check", [CalendarCheck, CalendarCheck2]],
  ["calendar-x", [CalendarX2, CalendarOff, CalendarX]],
  ["chat", [MessagesSquare, MessageSquare, MessageSquareText, MessageSquareQuote, MessageCircle, MessageCircleQuestion, MessageCircleMore, MessageCircleHeart, Inbox]],
  ["care", [HeartHandshake, HandHeart, Heart]],
  ["bot", [Bot]],
  ["person", [UserRound, User, IdCard, Contact]],
  ["person-check", [UserRoundCheck, UserCheck]],
  ["person-plus", [UserPlus, UserRoundPlus]],
  ["person-x", [UserRoundX, UserRoundMinus, UserX, UserMinus]],
  ["staff", [UserRoundCog, UserCog, Headset]],
  ["people", [Users, UsersRound]],
  ["wallet", [Wallet, WalletCards]],
  ["coins", [Coins, HandCoins, CircleDollarSign, Banknote, PiggyBank]],
  ["receipt", [Receipt, ReceiptText]],
  ["card", [CreditCard]],
  ["trend", [TrendingUp, Activity, ChartLine]],
  ["bars", [BarChart3, ChartColumnBig, ChartBar]],
  ["layers", [Layers]],
  ["box", [Package, Boxes, PackageOpen]],
  ["box-check", [PackageCheck]],
  ["box-plus", [PackagePlus]],
  ["box-x", [PackageX]],
  ["store", [Store]],
  ["building", [Building2, Building]],
  ["bank", [Landmark]],
  ["shield", [ShieldCheck, Shield]],
  ["shield-alert", [ShieldAlert, ShieldX]],
  ["lock", [Lock]],
  ["lock-open", [LockOpen]],
  ["key", [KeyRound, Key]],
  ["phone", [Smartphone]],
  ["clock", [History, Clock, Clock3, Clock4, Timer, TimerReset]],
  ["hourglass", [Hourglass, TimerOff]],
  ["check", [CircleCheck, CircleCheckBig, BadgeCheck]],
  ["alert", [CircleAlert, OctagonAlert]],
  ["x", [CircleX]],
  ["info", [Info]],
  ["pause", [CirclePause]],
  ["warn", [TriangleAlert]],
  ["search", [Search]],
  ["search-x", [SearchX]],
  ["send", [Send]],
  ["mail", [Mail]],
  ["doc", [FileText, FileStack, FileType2, FileUp, File, Files, ScrollText]],
  ["sheet", [FileSpreadsheet, Table2, Sheet]],
  ["book", [BookOpen, BookOpenText, NotebookPen, BookDashed, BookAlert, Library, BookText]],
  ["book-check", [BookOpenCheck]],
  ["sliders", [SlidersHorizontal, Settings2, SlidersVertical]],
  ["gear", [Settings, ServerCog, Cog]],
  ["database", [Database, DatabaseZap]],
  ["ticket", [TicketPercent, Ticket]],
  ["tag", [Tag, Tags]],
  ["bed", [BedDouble, Bed]],
  ["trophy", [Trophy, Crown, Medal]],
  ["flame", [Flame]],
  ["bell", [BellRing, Bell]],
  ["clipboard", [ClipboardCheck, ListChecks, ClipboardList]],
  ["pin", [MapPin]],
  ["megaphone", [Megaphone]],
];

const artByIcon = new Map<LucideIcon, ArtKey>(artGroups.flatMap(([art, icons]) => icons.map((icon) => [icon, art] as const)));

/** Hình minh hoạ có sẵn cho biểu tượng này không (cho test và trang duyệt bộ icon). */
export function artFor(icon: LucideIcon): ArtKey | undefined {
  return artByIcon.get(icon);
}

const sizes = { sm: "size-8", md: "size-10", lg: "size-12" };

/**
 * Biểu tượng minh hoạ "3D nhẹ" (kiểu lưới dịch vụ app Revoland, chủ dự án chọn 2026-12-12). Chỉ để trang trí (aria-hidden):
 * ý nghĩa nằm ở chữ bên cạnh. Hình có màu riêng nên `tone` chỉ quyết định màu khối dự phòng; `variant` giữ lại cho chỗ gọi
 * cũ, không còn tác dụng. Không đánh dấu "use client": trang server truyền thẳng component Lucide vào được.
 */
export function IconTile({
  icon: Icon,
  tone = "primary",
  size = "md",
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  /** Không còn tác dụng (bộ icon cũ có nền nhạt/đậm). */
  variant?: "soft" | "solid";
  size?: keyof typeof sizes;
  className?: string;
}) {
  const art = artByIcon.get(Icon);
  // Mỗi icon trên trang một tiền tố id riêng, kẻo gradient của icon này lấy nhầm của icon khác.
  const prefix = `a${useId().replace(/[^a-zA-Z0-9_-]/g, "")}_`;
  const html = useMemo(() => scopeIds(ART_SHADOW + (art ? arts[art] : gemBody(tone)), prefix), [art, tone, prefix]);
  return (
    <span className={cn("relative inline-flex shrink-0", sizes[size], className)} aria-hidden>
      <svg viewBox="0 0 48 48" className="size-full overflow-visible" dangerouslySetInnerHTML={{ __html: html }} />
      {!art && (
        <Icon
          className="absolute text-white"
          strokeWidth={2.4}
          style={{ left: GEM_GLYPH_BOX.left, top: GEM_GLYPH_BOX.top, width: GEM_GLYPH_BOX.size, height: GEM_GLYPH_BOX.size }}
        />
      )}
    </span>
  );
}
