import SwiftUI

struct ContentView: View {
    var body: some View {
        VStack {
            Text("Welcome to StepUp")
                .font(.largeTitle)
                .padding()
            Text("This is the foundational iOS scaffold.")
                .font(.subheadline)
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
