import { notFound } from "next/navigation";
import { requireUser, getCourseForUser } from "@/lib/session";
import { joinLiveSession, getLiveState } from "@/lib/actions/live";
import { LiveRoom } from "@/components/live-room";

export default async function LivePage({
  params,
}: {
  params: Promise<{ id: string; sid: string }>;
}) {
  const { id, sid } = await params;
  const user = await requireUser();
  const access = await getCourseForUser(id, user.id);
  if (!access) notFound();

  // Auto-join as a player (no-op for the host).
  await joinLiveSession(sid).catch(() => {});

  const initial = await getLiveState(sid);
  if (!initial.ok || !initial.state) notFound();

  return (
    <LiveRoom
      sessionId={sid}
      courseId={id}
      initialState={initial.state}
    />
  );
}
