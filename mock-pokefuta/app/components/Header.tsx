"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const iconClassName = "h-6 w-6";
const iconStrokeWidth = 1.5;

const HomeIcon = () => (
  <svg viewBox="0 0 24 24" className={iconClassName} fill="none" stroke="currentColor" strokeWidth={iconStrokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 10.5L12 3l9 7.5" />
    <path d="M5 10v10h14V10" />
  </svg>
);

const MapIcon = () => (
  <svg viewBox="0 0 24 24" className={iconClassName} fill="none" stroke="currentColor" strokeWidth={iconStrokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);

const UsersIcon = () => (
  <svg viewBox="0 0 24 24" className={iconClassName} fill="none" stroke="currentColor" strokeWidth={iconStrokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M16 11a3 3 0 1 0-6 0" />
    <path d="M8 21v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" />
    <path d="M4 12a3 3 0 1 0 6 0" />
    <path d="M2 21v-1a4 4 0 0 1 4-4" />
  </svg>
);

const BoardIcon = () => (
  <svg viewBox="0 0 24 24" className={iconClassName} fill="none" stroke="currentColor" strokeWidth={iconStrokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16" />
    <path d="M4 12h16" />
    <path d="M4 17h10" />
    <rect x="3" y="4" width="18" height="16" rx="2" />
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={iconStrokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z" />
    <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
  </svg>
);

const AdminIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={iconStrokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3 5 6v5c0 4.7 2.8 8.1 7 10 4.2-1.9 7-5.3 7-10V6l-7-3Z" />
    <path d="m9.5 12 1.7 1.7 3.5-3.7" />
  </svg>
);

type HeaderUser = { nickname: string; is_admin?: boolean } | null;

type MainNavigationProps = {
  isHome: boolean;
  isMap: boolean;
  isUsers: boolean;
  isBoard: boolean;
  mobile?: boolean;
};

function MainNavigation({ isHome, isMap, isUsers, isBoard, mobile = false }: MainNavigationProps) {
  const itemClass = (active: boolean) =>
    `flex flex-1 flex-col items-center justify-center rounded-xl font-medium transition ${
      mobile ? "min-h-16 -translate-y-1 pb-2 pt-0.5 text-[11px]" : "w-[3em] shrink-0 py-1 text-[10px]"
    } ${active ? "bg-emerald-50 text-blue-600" : "text-gray-600 hover:bg-gray-50 hover:text-blue-600"}`;

  const homeItem = (
    <Link key="home" href="/" aria-current={isHome ? "page" : undefined} className={itemClass(isHome)}>
      <HomeIcon />
      <span className="mt-0.5 whitespace-nowrap">ホーム</span>
    </Link>
  );
  const mapItem = (
    <Link key="map" href="/map" prefetch={false} aria-current={isMap ? "page" : undefined} className={itemClass(isMap)}>
      <MapIcon />
      <span className="mt-0.5 whitespace-nowrap">マップ</span>
    </Link>
  );
  const usersItem = (
    <Link key="users" href="/users" aria-current={isUsers ? "page" : undefined} className={itemClass(isUsers)}>
      <UsersIcon />
      <span className="mt-0.5 whitespace-nowrap">利用者一覧</span>
    </Link>
  );
  const boardItem = (
    <Link key="board" href="/board" aria-current={isBoard ? "page" : undefined} className={itemClass(isBoard)}>
      <BoardIcon />
      <span className="mt-0.5 whitespace-nowrap">掲示板</span>
    </Link>
  );

  return (
    <nav aria-label="メインメニュー" className={mobile ? "mx-auto flex max-w-md items-stretch gap-2 px-3 pb-1 pt-3" : "hidden items-start gap-4 sm:flex"}>
      {[homeItem, mapItem, boardItem, usersItem]}
    </nav>
  );
}

export default function Header({ user, unreadNotificationCount = 0 }: { user: HeaderUser; unreadNotificationCount?: number }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isMap = pathname === "/map";
  const isUsers = pathname?.startsWith("/users");
  const isBoard = pathname?.startsWith("/board");
  const isAccount = pathname?.startsWith("/account");
  const isAdmin = pathname?.startsWith("/admin");

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-white/95 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4">
          <Link href="/" className="shrink-0 whitespace-nowrap rounded-md px-1 py-2 text-[13px] font-semibold text-gray-800 sm:text-lg">
            Pokefuta-Tracker
          </Link>

          <div className="flex items-start gap-3 sm:gap-4">
            <MainNavigation isHome={isHome} isMap={isMap} isUsers={isUsers} isBoard={isBoard} />
            {user?.is_admin && (
              <Link
                href="/admin"
                aria-current={isAdmin ? "page" : undefined}
                aria-label="管理"
                className={`flex min-w-12 shrink-0 flex-col items-center rounded-lg px-1 py-1 text-[10px] font-medium transition ${
                  isAdmin ? "bg-emerald-50 text-emerald-700" : "text-gray-700 hover:bg-gray-50 hover:text-emerald-700"
                }`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-300 text-current">
                  <AdminIcon />
                </span>
                <span className="mt-1 whitespace-nowrap leading-3">管理</span>
              </Link>
            )}
            <Link
              href="/account"
              aria-current={isAccount ? "page" : undefined}
              aria-label={user ? `${user.nickname}のアカウント設定` : "アカウント設定"}
              className={`flex min-w-14 max-w-24 shrink-0 flex-col items-center rounded-lg px-1 py-1 text-[10px] font-medium transition ${
                isAccount ? "bg-emerald-50 text-blue-600" : "text-gray-700 hover:bg-gray-50 hover:text-blue-600"
              }`}
            >
              <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-gray-300 text-current">
                <UserIcon />
                {!isAccount && unreadNotificationCount > 0 && (
                  <span
                    className="absolute -right-2 -top-2 flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold leading-none text-white"
                    aria-label={`未読通知${unreadNotificationCount}件`}
                  >
                    {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                  </span>
                )}
              </span>
              <span className="mt-1 w-full truncate text-center leading-3">{user ? user.nickname : "ゲスト"}</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(74,105,75,0.12)] backdrop-blur-md sm:hidden">
        <MainNavigation isHome={isHome} isMap={isMap} isUsers={isUsers} isBoard={isBoard} mobile />
      </div>
    </>
  );
}
