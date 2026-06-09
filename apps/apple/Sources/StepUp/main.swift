import SwiftUI

@main
struct StepUpApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}

struct ContentView: View {
    var body: some View {
        NavigationStack {
            VStack {
                Image(systemName: "bell.slash")
                    .font(.system(size: 64))
                    .foregroundColor(.secondary)
                    .padding(.bottom, 16)

                Text("No notifications yet")
                    .font(.title2)
                    .fontWeight(.semibold)

                Text("When you have new activity, alerts, or mentions, they will appear here.")
                    .font(.body)
                    .foregroundColor(.secondary)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 32)
                    .padding(.top, 8)
            }
            .navigationTitle("Notifications")
        }
    }
}

#if os(macOS)
import AppKit
struct PlatformViewRepresentable: NSViewRepresentable {
    func makeNSView(context: Context) -> NSView {
        return NSView()
    }
    func updateNSView(_ nsView: NSView, context: Context) {}
}
#elseif os(iOS)
import UIKit
struct PlatformViewRepresentable: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView {
        return UIView()
    }
    func updateUIView(_ uiView: UIView, context: Context) {}
}
#endif
