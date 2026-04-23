"use client";

import { io, type Socket } from "socket.io-client";
import { apiBase } from "./auth/api";
import { getAuthToken } from "./auth/storage";

let socket: Socket | null = null;

function getSocketBaseUrl() {
  return apiBase;
}

export function getAppSocket() {
  const token = getAuthToken();

  if (!token) {
    return null;
  }

  if (socket && socket.connected) {
    return socket;
  }

  if (!socket) {
    socket = io(getSocketBaseUrl(), {
      transports: ["websocket"],
      auth: {
        token
      }
    });
  } else {
    socket.auth = { token };
    socket.connect();
  }

  return socket;
}

export function disconnectAppSocket() {
  socket?.disconnect();
}
