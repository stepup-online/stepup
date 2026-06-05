import SwiftUI

public struct ContentView: View {
    public init() {}

    public var body: some View {
        NavigationView {
            List {
                Section(header: Text("Dashboard")) {
                    NavigationLink(destination: Text("Analytics Integration")) {
                        Label("Analytics", systemImage: "chart.bar")
                    }
                    NavigationLink(destination: Text("Finance Module")) {
                        Label("Finance", systemImage: "dollarsign.circle")
                    }
                    NavigationLink(destination: Text("Communication Tools")) {
                        Label("Communication", systemImage: "message")
                    }
                }

                Section(header: Text("Settings")) {
                    NavigationLink(destination: Text("User Profile")) {
                        Label("Profile", systemImage: "person.circle")
                    }
                    NavigationLink(destination: Text("Tenant Settings")) {
                        Label("Tenant Configuration", systemImage: "building.2")
                    }
                }
            }
            .navigationTitle("StepUp OS")
        }
    }
}