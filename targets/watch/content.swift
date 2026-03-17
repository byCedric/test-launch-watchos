import SwiftUI

// MARK: - Data Model

struct ClaudeStatus: Codable {
    let is2x: Bool
    let promoActive: Bool
    let isPeak: Bool
    let isWeekend: Bool
    let peakHours: String
    let promoPeriod: String
    let currentTimeET: String
    let currentTimeUser: String
    let currentDayET: String
    let currentDayUser: String
    let userTimezone: String
    let timestamp: String
    let standardWindowExpiresInSeconds: Int?
    let standardWindowExpiresIn: String?

    // Custom coding keys for the "2x" prefixed fields
    enum CodingKeys: String, CodingKey {
        case is2x, promoActive, isPeak, isWeekend, peakHours, promoPeriod
        case currentTimeET, currentTimeUser, currentDayET, currentDayUser
        case userTimezone, timestamp
        case twoXWindowExpiresInSeconds = "2xWindowExpiresInSeconds"
        case twoXWindowExpiresIn = "2xWindowExpiresIn"
        case standardWindowExpiresInSeconds, standardWindowExpiresIn
    }

    let twoXWindowExpiresInSeconds: Int?
    let twoXWindowExpiresIn: String?
}

// MARK: - View Model

@MainActor
class StatusViewModel: ObservableObject {
    @Published var status: ClaudeStatus?
    @Published var countdown: Int = 0
    @Published var isLoading = true
    @Published var error: String?

    private var timer: Timer?
    private var refreshTimer: Timer?

    func startPolling() {
        Task { await fetchStatus() }
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
            guard let self else { return }
            Task { @MainActor in await self.fetchStatus() }
        }
        timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            guard let self else { return }
            Task { @MainActor in
                if self.countdown > 0 { self.countdown -= 1 }
            }
        }
    }

    func stopPolling() {
        timer?.invalidate()
        refreshTimer?.invalidate()
        timer = nil
        refreshTimer = nil
    }

    func fetchStatus() async {
        guard let url = URL(string: "https://isclaude2x.com/json") else { return }
        do {
            let (data, _) = try await URLSession.shared.data(from: url)
            let decoded = try JSONDecoder().decode(ClaudeStatus.self, from: data)
            status = decoded
            if decoded.is2x {
                countdown = decoded.twoXWindowExpiresInSeconds ?? 0
            } else {
                countdown = decoded.standardWindowExpiresInSeconds ?? 0
            }
            isLoading = false
            error = nil
        } catch {
            self.error = "Connection failed"
            isLoading = false
        }
    }

    var countdownFormatted: (h: String, m: String, s: String) {
        let h = countdown / 3600
        let m = (countdown % 3600) / 60
        let s = countdown % 60
        return (
            String(format: "%d", h),
            String(format: "%02d", m),
            String(format: "%02d", s)
        )
    }
}

// MARK: - Main View

struct ContentView: View {
    @StateObject private var viewModel = StatusViewModel()

    var body: some View {
        NavigationStack {
            ScrollView {
                if viewModel.isLoading {
                    ProgressView()
                        .padding(.top, 30)
                } else if let status = viewModel.status {
                    StatusContent(status: status, viewModel: viewModel)
                } else if let error = viewModel.error {
                    VStack(spacing: 8) {
                        Image(systemName: "wifi.slash")
                            .font(.title2)
                            .foregroundStyle(.secondary)
                        Text(error)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.top, 30)
                }
            }
            .navigationTitle("Claude 2x")
        }
        .onAppear { viewModel.startPolling() }
        .onDisappear { viewModel.stopPolling() }
    }
}

struct StatusContent: View {
    let status: ClaudeStatus
    @ObservedObject var viewModel: StatusViewModel

    var accentColor: Color { status.is2x ? .green : .orange }
    var countdownLabel: String { status.is2x ? "2X ENDS IN" : "2X RESUMES IN" }

    var body: some View {
        VStack(spacing: 12) {
            // Big YES/NO
            Text(status.is2x ? "YES" : "NO")
                .font(.system(size: 52, weight: .black))
                .foregroundStyle(accentColor)
                .shadow(color: accentColor.opacity(0.4), radius: 12)

            // Subtitle
            Text(status.is2x ? "2x usage active" : "Standard usage")
                .font(.caption)
                .foregroundStyle(.secondary)

            // Countdown
            if viewModel.countdown > 0 {
                VStack(spacing: 4) {
                    Text(countdownLabel)
                        .font(.system(size: 9, weight: .semibold))
                        .foregroundStyle(.secondary)
                        .tracking(1.5)

                    let t = viewModel.countdownFormatted
                    HStack(spacing: 2) {
                        CountdownSegment(value: t.h, unit: "h", color: accentColor)
                        CountdownSegment(value: t.m, unit: "m", color: accentColor)
                        CountdownSegment(value: t.s, unit: "s", color: accentColor)
                    }
                }
                .padding(.top, 4)
            }

            // Peak bar
            PeakBarView(is2x: status.is2x)
                .padding(.top, 6)

            // Time
            VStack(spacing: 2) {
                Text("ET: \(status.currentTimeET)")
                    .font(.caption2.monospacedDigit())
                    .foregroundStyle(.secondary)
                Text(status.currentDayET)
                    .font(.system(size: 10))
                    .foregroundStyle(.tertiary)
            }
            .padding(.top, 4)
        }
        .padding(.horizontal, 4)
    }
}

struct CountdownSegment: View {
    let value: String
    let unit: String
    let color: Color

    var body: some View {
        HStack(spacing: 1) {
            Text(value)
                .font(.system(size: 22, weight: .bold).monospacedDigit())
                .foregroundStyle(color)
            Text(unit)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(color)
        }
        .padding(.horizontal, 2)
    }
}

struct PeakBarView: View {
    let is2x: Bool

    var body: some View {
        VStack(spacing: 4) {
            GeometryReader { geo in
                let w = geo.size.width
                HStack(spacing: 0) {
                    // 12AM-8AM = 2x (green) - 8/24 of day
                    Rectangle()
                        .fill(Color.green)
                        .frame(width: w * (8.0 / 24.0))
                    // 8AM-2PM = standard (orange) - 6/24 of day
                    Rectangle()
                        .fill(Color.orange)
                        .frame(width: w * (6.0 / 24.0))
                    // 2PM-12AM = 2x (green) - 10/24 of day
                    Rectangle()
                        .fill(Color.green)
                        .frame(width: w * (10.0 / 24.0))
                }
                .clipShape(Capsule())
            }
            .frame(height: 6)

            HStack {
                Text("8AM")
                    .font(.system(size: 8))
                    .foregroundStyle(.tertiary)
                Spacer()
                Text("2PM")
                    .font(.system(size: 8))
                    .foregroundStyle(.tertiary)
            }
            .padding(.horizontal, 2)

            HStack(spacing: 8) {
                Label {
                    Text("2x")
                        .font(.system(size: 9))
                } icon: {
                    Circle()
                        .fill(.green)
                        .frame(width: 5, height: 5)
                }
                Label {
                    Text("Std")
                        .font(.system(size: 9))
                } icon: {
                    Circle()
                        .fill(.orange)
                        .frame(width: 5, height: 5)
                }
            }
            .foregroundStyle(.secondary)
        }
    }
}

struct ContentView_Previews: PreviewProvider {
    static var previews: some View {
        ContentView()
    }
}
