import UserNotifications

/// The iPhone's own notification, once a day, at the minute chosen in the web app's Settings. The phone keeps it by itself.
enum Reminder {
    private static let id = "daily"

    /// Minutes after midnight, or less than nought for none. False: the reader has not allowed notifications.
    static func set(_ minute: Int, arabic: Bool) async -> Bool {
        let all = UNUserNotificationCenter.current()
        guard (0 ..< 1440).contains(minute) else {
            all.removePendingNotificationRequests(withIdentifiers: [id])
            return true
        }
        guard (try? await all.requestAuthorization(options: [.alert, .sound])) == true else { return false }
        let note = UNMutableNotificationContent()
        note.title = arabic ? "حان وقت وردك من القرآن" : "Time for your Quran"
        note.body = arabic ? "صفحة كل يوم تبقيك قريبًا منه." : "A page a day keeps it close."
        note.sound = .default
        let at = DateComponents(hour: minute / 60, minute: minute % 60)
        // One of the same name takes the place of the one before.
        let set = (try? await all.add(UNNotificationRequest(identifier: id, content: note, trigger: UNCalendarNotificationTrigger(dateMatching: at, repeats: true)))) != nil
        #if DEBUG
        for r in await all.pendingNotificationRequests() { print("SAY reminder", r.content.title, (r.trigger as? UNCalendarNotificationTrigger)?.nextTriggerDate() as Any); fflush(stdout) }
        #endif
        return set
    }
}
