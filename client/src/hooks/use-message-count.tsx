import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

export function useMessageCount(): number {
  const { user } = useAuth();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['/api/messages/unread-count'],
    enabled: !!user,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  return Number(unreadCount) || 0;
}