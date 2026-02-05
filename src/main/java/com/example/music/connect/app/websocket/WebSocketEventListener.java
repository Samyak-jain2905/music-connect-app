package com.example.music.connect.app.websocket;



import com.example.music.connect.app.controller.AudioController;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
public class WebSocketEventListener {

    private final AudioController controller;

    public WebSocketEventListener(AudioController controller) {
        this.controller = controller;
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {

        StompHeaderAccessor sha = StompHeaderAccessor.wrap(event.getMessage());

        String username = (String) sha.getSessionAttributes().get("username");
        String room = (String) sha.getSessionAttributes().get("room");

        if(username != null && room != null) {
            controller.userLeft(room, username);
        }
    }
}
