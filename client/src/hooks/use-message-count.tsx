import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

export function useMessageCount(): number {
  const { user } = useAuth();

  const { data: unreadCount = 0, error } = useQuery({
    queryKey: ['/api/messages/unread-count'],
    enabled: !!user,
    refetchInterval: 30000, // Refetch every 30 seconds
    retry: 1,
    retryOnMount: false,
  });

  // If API fails, return 0 to prevent UI issues
  if (error) {
    console.log('Message count API error, using fallback');
    return 0;
  }

  return Number(unreadCount) || 0;
}