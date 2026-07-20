import { CommandMenu } from './command-menu';
import { MobileNav } from './mobile-nav';
import { NotificationsMenu } from './notifications-menu';
import { StoreSwitcher, type StoreInfo } from './store-switcher';
import { ThemeToggle } from './theme-toggle';
import { UserMenu, type UserInfo } from './user-menu';

export function Topbar({ user, store }: { user: UserInfo; store: StoreInfo }) {
  return (
    <header className="bg-background/80 sticky top-0 z-30 flex h-16 items-center gap-3 border-b px-4 backdrop-blur-md md:px-6">
      <MobileNav />

      <div className="flex items-center gap-2">
        <StoreSwitcher store={store} />
      </div>

      <div className="mx-auto hidden max-w-md flex-1 justify-center md:flex">
        <CommandMenu />
      </div>

      <div className="ml-auto flex items-center gap-1 md:ml-0">
        <NotificationsMenu />
        <ThemeToggle />
        <div className="bg-border mx-1 hidden h-6 w-px sm:block" />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
