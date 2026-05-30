import { Topbar } from "@/components/topbar";
import { requireUser } from "@/lib/session";
import { getNotifications } from "@/lib/actions/notifications";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const { items, unread } = await getNotifications(user.id);
  return (
    <div className="min-h-screen bg-background">
      <Topbar
        name={user.name}
        role={user.role}
        notifications={items}
        unread={unread}
      />
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">{children}</main>
    </div>
  );
}
