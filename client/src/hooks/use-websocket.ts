import { useEffect, useRef, useCallback, useState } from "react";
import { queryClient } from "@/lib/queryClient";

type MessageHandler = (data: unknown) => void;

interface WebSocketMessage {
  type: string;
  data: unknown;
}

export type ConnectionStatus = "connecting" | "connected" | "disconnected" | "failed";

const MAX_RECONNECT_ATTEMPTS = 10;
const INITIAL_RECONNECT_DELAY = 1000;
const MAX_RECONNECT_DELAY = 30000;

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef<Map<string, MessageHandler[]>>(new Map());
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("disconnected");

  const getReconnectDelay = useCallback(() => {
    const delay = Math.min(
      INITIAL_RECONNECT_DELAY * Math.pow(2, reconnectAttemptsRef.current),
      MAX_RECONNECT_DELAY
    );
    const jitter = delay * 0.2 * Math.random();
    return delay + jitter;
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
      console.error("WebSocket: Max reconnection attempts reached");
      setConnectionStatus("failed");
      return;
    }

    setConnectionStatus("connecting");

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    try {
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("WebSocket connected");
        reconnectAttemptsRef.current = 0;
        setConnectionStatus("connected");
      };

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          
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

          const handlers = handlersRef.current.get(message.type) || [];
          handlers.forEach((handler) => handler(message.data));
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      };

      ws.onclose = (event) => {
        setConnectionStatus("disconnected");
        wsRef.current = null;
        
        if (!event.wasClean) {
          reconnectAttemptsRef.current++;
          const delay = getReconnectDelay();
          console.log(`WebSocket disconnected, reconnecting in ${Math.round(delay)}ms (attempt ${reconnectAttemptsRef.current}/${MAX_RECONNECT_ATTEMPTS})`);
          reconnectTimeoutRef.current = setTimeout(connect, delay);
        }
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
      };

      wsRef.current = ws;
    } catch (error) {
      console.error("Failed to connect WebSocket:", error);
      reconnectAttemptsRef.current++;
      const delay = getReconnectDelay();
      reconnectTimeoutRef.current = setTimeout(connect, delay);
    }
  }, [getReconnectDelay]);

  const reconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
    reconnectAttemptsRef.current = 0;
    connect();
  }, [connect]);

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

  return { subscribe, connectionStatus, reconnect };
}
