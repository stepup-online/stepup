import Foundation
import SwiftUI

class AppCoordinator: ObservableObject {
    @Published var currentRoute: AppRoute = .home

    enum AppRoute {
        case login
        case home
        case settings
    }

    func navigate(to route: AppRoute) {
        currentRoute = route
    }
}
