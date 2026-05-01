import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  ScanLine,
  History,
  Settings,
  LogOut,
  Smartphone,
  Menu,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSettings } from "@/contexts/SettingsContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import {
  APP_NAME,
  APP_SUBTITLE,
  emitInventoryUpdated,
  ensureDemoData,
} from "@/lib/inventory";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/products", label: "Products", icon: Package },
  { to: "/products/add", label: "Add Product", icon: PlusCircle },
  { to: "/scan", label: "Scan QR", icon: ScanLine },
  { to: "/sales", label: "Sales", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

const SidebarContent = ({ onNav }: { onNav?: () => void }) => {
  const { user, role, signOut } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  return (
    <div
      className="flex h-full flex-col text-[hsl(var(--sidebar-fg))]"
      style={{ background: "var(--gradient-dark)" }}
    >
      <div className="border-b border-[hsl(var(--sidebar-border))] p-5">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg"
            style={{ background: "var(--gradient-primary)" }}
          >
            <Smartphone className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold">{settings.shop_name}</div>
            <div className="truncate text-xs text-[hsl(var(--sidebar-muted))]">
              Stock Manager
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-[hsl(var(--sidebar-muted))]">
          {APP_SUBTITLE}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNav}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[hsl(var(--sidebar-active))] text-white"
                  : "text-[hsl(var(--sidebar-fg))] hover:bg-[hsl(var(--sidebar-border))]",
              )
            }
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[hsl(var(--sidebar-border))] p-3">
        <div className="mb-2 px-3 py-2">
          <div className="truncate text-sm font-medium">{user?.email}</div>
          <div className="text-xs capitalize text-[hsl(var(--sidebar-muted))]">
            {role ?? "-"}
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start text-[hsl(var(--sidebar-fg))] hover:bg-[hsl(var(--sidebar-border))] hover:text-white"
          onClick={async () => {
            await signOut();
            navigate("/login");
          }}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );
};

export const AppLayout = () => {
  const [open, setOpen] = useState(false);
  const { settings } = useSettings();
  const { user } = useAuth();
  const seededUserRef = useRef<string | null>(null);

  useEffect(() => {
    document.title = APP_NAME;
  }, [settings.shop_name]);

  useEffect(() => {
    if (!user || seededUserRef.current === user.id) return;

    seededUserRef.current = user.id;
    void ensureDemoData(user.id, { onlyWhenEmpty: true })
      .then((result) => {
        if (result.insertedProducts > 0) {
          emitInventoryUpdated();
          toast.success("QeraMobiShop demo data loaded.");
        }
      })
      .catch((error: { message?: string }) => {
        toast.error(error.message ?? "Could not load demo data.");
      });
  }, [user]);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border md:block">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:ml-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-card px-4 md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open navigation">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SidebarContent onNav={() => setOpen(false)} />
            </SheetContent>
          </Sheet>

          <div className="min-w-0">
            <div className="truncate font-semibold">{settings.shop_name}</div>
            <div className="truncate text-xs text-muted-foreground">
              Stock Manager
            </div>
          </div>
        </header>

        <main className="mx-auto flex-1 w-full max-w-7xl p-4 pb-24 md:p-8 md:pb-8">
          <Outlet />
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card md:hidden no-print">
          {[nav[0], nav[1], nav[3], nav[4], nav[5]].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center justify-center gap-1 py-2 text-xs",
                  isActive ? "text-primary" : "text-muted-foreground",
                )
              }
            >
              <item.icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
};
