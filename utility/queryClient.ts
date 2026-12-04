import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false, // Prevents duplicate requests on window/app focus
      refetchOnReconnect: false,
      refetchOnMount: false,
      retry: 1,
    },
  },
});
