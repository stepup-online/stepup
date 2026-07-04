import Foundation

class TelemetryManager {
    static let shared = TelemetryManager()

    func logEvent(name: String, parameters: [String: Any]? = nil) {
        print("Logging event: \(name), parameters: \(String(describing: parameters))")
    }

    func recordCrash(error: Error) {
        print("Recording crash: \(error.localizedDescription)")
    }
}
