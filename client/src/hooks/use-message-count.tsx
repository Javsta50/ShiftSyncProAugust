import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

export function useMessageCount(): number {
  const { user } = useAuth();

  const { data: unreadCount = 0, error } = useQuery({
    queryKey: ['/api/messages/unread-count'],
    enabled: !!user,
    refetchInterval: 15000, // Refetch every 15 seconds for more real-time updates
    retry: 2,
    retryOnMount: true,
    refetchOnWindowFocus: true, // Refetch when user returns to tab
    staleTime: 10000, // Consider data stale after 10 seconds
  });

  // If API fails, return 0 to prevent UI issues
  if (error) {
    console.log('Message count API error, using fallback');
    return 0;
  }

  return Number(unreadCount) || 0;
}