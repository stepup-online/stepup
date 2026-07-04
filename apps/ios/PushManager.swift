import Foundation

class PushManager {
    static let shared = PushManager()

    func registerForPushNotifications() {
        print("Registering for push notifications...")
    }

    func handlePushNotification(userInfo: [AnyHashable: Any]) {
        print("Handling push notification: \(userInfo)")
    }
}
