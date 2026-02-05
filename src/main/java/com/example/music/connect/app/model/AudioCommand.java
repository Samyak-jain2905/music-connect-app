package com.example.music.connect.app.model;

public class AudioCommand {

    private String action;   // PLAY, PAUSE, RESUME, VOLUME, JOIN, CHAT, USERS
    private String audioUrl;
    private long startTime;
    private double volume;
    private String room;

    private String username;
    private String message;

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getAudioUrl() { return audioUrl; }
    public void setAudioUrl(String audioUrl) { this.audioUrl = audioUrl; }

    public long getStartTime() { return startTime; }
    public void setStartTime(long startTime) { this.startTime = startTime; }

    public double getVolume() { return volume; }
    public void setVolume(double volume) { this.volume = volume; }

    public String getRoom() { return room; }
    public void setRoom(String room) { this.room = room; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
