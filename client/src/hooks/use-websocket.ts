import { useEffect, useRef, useCallback } from "react";
import { queryClient } from "@/lib/queryClient";

type MessageHandler = (data: unknown) => void;

interface WebSocketMessage {
  type: string;
  data: unknown;
}

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef<Map<string, MessageHandler[]>>(new Map());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    try {
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("WebSocket connected");
      };

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          
          // Invalidate relevant queries based on message type
          if (message.type.startsWith("company:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
          }
          if (message.type.startsWith("agent:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
          }
          if (message.type.startsWith("activity:") || message.type.startsWith("command:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/activities"] });
          }
          if (message.type.startsWith("memory:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
          }
          if (message.type.startsWith("improvement:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/improvements"] });
          }
          if (message.type.startsWith("transaction:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/financial-transactions"] });
          }
          if (message.type.startsWith("event:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/calendar-events"] });
          }
          if (message.type.startsWith("knowledge:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/knowledge"] });
          }
          if (message.type.startsWith("task:")) {
            queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
          }
          if (message.type === "agent:status") {
            queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
          }

          // Call registered handlers
          const handlers = handlersRef.current.get(message.type) || [];
          handlers.forEach((handler) => handler(message.data));
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      };

      ws.onclose = () => {
        console.log("WebSocket disconnected, attempting to reconnect...");
        reconnectTimeoutRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      wsRef.current = ws;
    } catch (error) {
      console.error("Failed to connect WebSocket:", error);
      reconnectTimeoutRef.current = setTimeout(connect, 3000);
    }
  }, []);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  const subscribe = useCallback((type: string, handler: MessageHandler) => {
    const handlers = handlersRef.current.get(type) || [];
    handlers.push(handler);
    handlersRef.current.set(type, handlers);

    return () => {
      const handlers = handlersRef.current.get(type) || [];
      handlersRef.current.set(
        type,
        handlers.filter((h) => h !== handler)
      );
    };
  }, []);

  return { subscribe };
}
