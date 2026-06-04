import Foundation

struct Tenant: Codable, Identifiable {
    let id: String
    let name: String
    let domain: String?
}
