@preconcurrency import AVFoundation
@preconcurrency import Speech

/// Apple's own speech listener, over the internet: only for the welcome's Al-Ikhlas, before the app's own listener has
/// been downloaded (src/v2/onlineEar.ts). Safari's version of it does not work inside an app.
@MainActor
final class Ear {
    /// "words" with what was heard so far, "level" in dB, "state" with "on", "off", "denied" or "failed".
    var tell: (String, Any) -> Void = { _, _ in }
    private var engine: AVAudioEngine?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    /// Which listening is under way: what an earlier one still sends is dropped.
    private var turn = 0

    func start(expecting words: [String]) {
        stop()
        turn += 1
        let mine = turn
        Task {
            guard await Self.allowed() else { return finish(mine, "denied") }
            guard mine == turn else { return }
            begin(mine, words)
        }
    }

    func stop() {
        turn += 1
        let was = engine
        was?.inputNode.removeTap(onBus: 0)
        was?.stop()
        request?.endAudio()
        task?.cancel()
        (engine, request, task) = (nil, nil, nil)
        if was != nil { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }

    private func finish(_ mine: Int, _ state: String) {
        guard mine == turn else { return }
        stop()
        tell("state", state)
    }

    private func begin(_ mine: Int, _ words: [String]) {
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "ar-SA")), recognizer.isAvailable else {
            return finish(mine, "failed")
        }
        let engine = AVAudioEngine()
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        request.taskHint = .dictation
        request.contextualStrings = words
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP])
            // Sound handed over in short pieces, so a word is on its way to Apple as soon as it is said.
            try? session.setPreferredIOBufferDuration(0.01)
            try session.setActive(true)
            self.engine = engine
            let format = engine.inputNode.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { return finish(mine, "failed") }
            Self.tap(engine.inputNode, format, into: request) { db, air in
                Task { @MainActor [weak self] in
                    guard let self, self.turn == mine else { return }
                    self.tell("air", air)
                    self.tell("level", db)
                }
            }
            engine.prepare()
            try engine.start()
        } catch {
            return finish(mine, "failed")
        }
        self.request = request
        task = Self.listen(recognizer, request) { text, ended, failed in
            Task { @MainActor [weak self] in
                guard let self, self.turn == mine else { return }
                if let text { self.tell("words", text) }
                // A minute is Apple's limit, and silence ends it too: the next tap begins again.
                if failed && text == nil { self.finish(mine, "failed") } else if ended { self.finish(mine, "off") }
            }
        }
        tell("state", "on")
    }

    // The three below are called back on threads of the system's own, so none of them may belong to the main one.

    private nonisolated static func allowed() async -> Bool {
        let speech = await withCheckedContinuation { (c: CheckedContinuation<Bool, Never>) in
            SFSpeechRecognizer.requestAuthorization { @Sendable in c.resume(returning: $0 == .authorized) }
        }
        guard speech else { return false }
        return await AVAudioApplication.requestRecordPermission()
    }

    private nonisolated static func tap(
        _ node: AVAudioInputNode, _ format: AVAudioFormat, into request: SFSpeechAudioBufferRecognitionRequest,
        level: @escaping @Sendable (Double, Double) -> Void
    ) {
        nonisolated(unsafe) let request = request
        let lag = max(1, Int((format.sampleRate / 16_000).rounded()))
        node.installTap(onBus: 0, bufferSize: 1024, format: format) { @Sendable buffer, _ in
            request.append(buffer)
            guard let x = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return }
            // How much of it is breath and letters rather than voice, as src/recite/brightness.ts reckons it.
            var sum: Float = 0, quick: Float = 0
            for i in 0..<Int(buffer.frameLength) {
                sum += x[i] * x[i]
                if i >= lag { quick += (x[i] - x[i - lag]) * (x[i] - x[i - lag]) }
            }
            let air = sum < 1e-9 ? 0 : min(1, max(0, (10 * log10(quick / sum + 1e-10) + 12) / 14))
            level(Double(10 * log10(sum / Float(buffer.frameLength) + 1e-10)), Double(air))
        }
    }

    private nonisolated static func listen(
        _ recognizer: SFSpeechRecognizer, _ request: SFSpeechAudioBufferRecognitionRequest,
        heard: @escaping @Sendable (String?, Bool, Bool) -> Void
    ) -> SFSpeechRecognitionTask {
        recognizer.recognitionTask(with: request) { @Sendable result, error in
            heard(result?.bestTranscription.formattedString, (result?.isFinal ?? false) || error != nil, error != nil)
        }
    }
}
