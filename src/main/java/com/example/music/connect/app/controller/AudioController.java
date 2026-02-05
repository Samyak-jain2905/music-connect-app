package com.example.music.connect.app.controller;

import com.example.music.connect.app.model.AudioCommand;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.util.*;

@RestController
public class AudioController {

    private final SimpMessagingTemplate template;

    private final Map<String, Set<String>> rooms = new HashMap<>();
    private final Map<String, String> roomHosts = new HashMap<>();

    private final String AUDIO_DIR = System.getProperty("user.dir") + "/src/main/resources/static/audio/";

    public AudioController(SimpMessagingTemplate template) {
        this.template = template;
        new File(AUDIO_DIR).mkdirs();
    }

    private void send(String room, AudioCommand cmd) {
        template.convertAndSend("/topic/" + room, cmd);
    }

    private boolean isHost(String room, String user) {
        return user != null && user.equals(roomHosts.get(room));
    }

    // ================= JOIN =================

    @MessageMapping("/join")
    public void join(AudioCommand cmd,
            org.springframework.messaging.Message<?> message) {

        rooms.putIfAbsent(cmd.getRoom(), new HashSet<>());
        rooms.get(cmd.getRoom()).add(cmd.getUsername());

        // First user becomes host
        roomHosts.putIfAbsent(cmd.getRoom(), cmd.getUsername());

        AudioCommand notice = new AudioCommand();
        notice.setAction("CHAT");
        notice.setMessage(cmd.getUsername() + " joined");
        notice.setUsername(cmd.getUsername());
        send(cmd.getRoom(), notice);

        AudioCommand hostMsg = new AudioCommand();
        hostMsg.setAction("HOST");
        hostMsg.setUsername(roomHosts.get(cmd.getRoom()));
        send(cmd.getRoom(), hostMsg);

        broadcastUsers(cmd.getRoom());
    }

    public void userLeft(String room, String username) {

        if (room == null || username == null)
            return;

        if (rooms.containsKey(room)) {
            rooms.get(room).remove(username);
        }

        // If host left, assign new host
        if (username.equals(roomHosts.get(room))) {

            if (rooms.containsKey(room) && !rooms.get(room).isEmpty()) {
                String newHost = rooms.get(room).iterator().next();
                roomHosts.put(room, newHost);

                AudioCommand hostMsg = new AudioCommand();
                hostMsg.setAction("HOST");
                hostMsg.setUsername(newHost);
                send(room, hostMsg);
            } else {
                roomHosts.remove(room);
            }
        }

        AudioCommand notice = new AudioCommand();
        notice.setAction("CHAT");
        notice.setUsername(username);
        notice.setMessage(username + " left");
        send(room, notice);

        broadcastUsers(room);
    }

    private void broadcastUsers(String room) {
        AudioCommand users = new AudioCommand();
        users.setAction("USERS");
        users.setMessage(String.join(",", rooms.get(room)));
        send(room, users);
    }

    // ================= AUDIO (HOST ONLY) =================

    @PostMapping("/play/{room}/{user}")
    public void play(@PathVariable String room,
            @PathVariable String user,
            @RequestParam(defaultValue = "song.mp3") String song) {

        if (!isHost(room, user))
            return;

        AudioCommand c = new AudioCommand();
        c.setAction("PLAY");
        // Ensure we sanitize or encode if needed, but for now simple append
        c.setAudioUrl("/audio/" + song);
        c.setStartTime(System.currentTimeMillis() + 1000);
        send(room, c);
    }

    @PostMapping("/pause/{room}/{user}")
    public void pause(@PathVariable String room, @PathVariable String user) {
        if (!isHost(room, user))
            return;
        AudioCommand c = new AudioCommand();
        c.setAction("PAUSE");
        send(room, c);
    }

    @PostMapping("/resume/{room}/{user}")
    public void resume(@PathVariable String room, @PathVariable String user) {
        if (!isHost(room, user))
            return;
        AudioCommand c = new AudioCommand();
        c.setAction("RESUME");
        send(room, c);
    }

    @PostMapping("/volume/{room}/{user}/{value}")
    public void volume(@PathVariable String room, @PathVariable String user, @PathVariable double value) {
        if (!isHost(room, user))
            return;
        AudioCommand c = new AudioCommand();
        c.setAction("VOLUME");
        c.setVolume(value);
        send(room, c);
    }

    // ================= CHAT =================

    @MessageMapping("/chat")
    public void chat(AudioCommand cmd) {
        cmd.setAction("CHAT");
        send(cmd.getRoom(), cmd);
    }

    // ================= UPLOAD (HOST ONLY) =================

    @PostMapping("/upload/{room}/{user}")
    public String upload(@PathVariable String room,
            @PathVariable String user,
            @RequestParam MultipartFile file) throws Exception {

        if (!isHost(room, user))
            return "NOT_HOST";

        String filename = file.getOriginalFilename();
        if (filename == null || filename.isEmpty())
            filename = "song.mp3";

        // Basic sanitation against traversal
        filename = new File(filename).getName();

        File dest = new File(AUDIO_DIR + filename);
        file.transferTo(dest);

        return "OK";
    }

    // ================= SONG LIST =================

    @GetMapping("/songs")
    public List<String> songs() {
        File dir = new File(AUDIO_DIR);
        String[] files = dir.list((d, name) -> name.endsWith(".mp3"));
        return files != null ? Arrays.asList(files) : Collections.emptyList();
    }
}
