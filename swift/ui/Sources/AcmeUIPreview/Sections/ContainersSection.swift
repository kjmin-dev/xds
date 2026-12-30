import AcmeUI
import SwiftUI

public struct ContainersSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var expanded: Set<String> = ["tokens"]
    @State private var sort: TableSort? = TableSort(column: "name", direction: .ascending)

    public init() {}

    public var body: some View {
        let people = [
            AvatarPerson(name: "Mina Kim"),
            AvatarPerson(name: "Alex Park"),
            AvatarPerson(name: "Joon Lee"),
            AvatarPerson(name: "Sora Han"),
            AvatarPerson(name: "Dan Cho"),
        ]

        PreviewSection("Containers & Data", description: "Avatars, cards, media, rows, accordion, and table.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                HStack(spacing: theme.space.s2) {
                    AcmeAvatar(name: "Mina Kim", size: .sm)
                    AcmeAvatar(name: "Alex Park", size: .md)
                    AcmeAvatar(name: "Joon Lee", size: .lg)
                    AcmeAvatar(name: "Sora Han", size: .xl)
                    Spacer()
                    AcmeAvatarStack(people: people, size: .md, max: 3)
                }

                AcmeCard(
                    title: "Design tokens",
                    description: "Single source of truth compiled for eight clients.",
                    content: { EmptyView() },
                    actions: {
                        AcmeButton("Inspect", variant: .primary, size: .sm) {}
                        AcmeButton("Docs", variant: .ghost, size: .sm) {}
                    }
                )

                AcmeCard(
                    title: "Selected card",
                    description: "Interactive selectable surface.",
                    selected: true,
                    onPress: {}
                )

                AcmeThumbnail(alt: "Featured", ratio: .r16x9, badge: "12:34", progress: 0.65)

                AcmeMediaCard(
                    alt: "SwiftUI tutorial",
                    ratio: .r16x9,
                    badge: "NEW",
                    progress: 0.4,
                    title: "Building native iOS components",
                    meta: "14 min · Design Systems",
                    layout: .horizontal
                )

                AcmeCard(flush: true) {
                    VStack(spacing: 0) {
                        AcmeListRow(
                            title: "Appearance",
                            description: "Light, dark, and contrast",
                            chevron: true,
                            onPress: {},
                            leading: {
                                AcmeIcon(.palette, size: .md, color: theme.colors.textSecondary)
                            },
                            trailing: { EmptyView() }
                        )
                        AcmeDivider()
                        AcmeListRow(
                            title: "Active workspace",
                            description: "Selected row state",
                            selected: true,
                            onPress: {}
                        ) {
                            AcmeIcon(.check, size: .sm, color: theme.colors.accentDefault)
                        }
                    }
                }

                AcmeAccordion(
                    items: [
                        AccordionItem(value: "tokens", title: "How do tokens work?", description: "DTCG JSON to Swift") {
                            AcmeText(
                                "Tokens are compiled from design/tokens into Tokens.swift.",
                                variant: .detail,
                                tone: .secondary
                            )
                        },
                        AccordionItem(value: "uikit", title: "Can UIKit apps use AcmeUI?") {
                            AcmeText(
                                "Yes, via AcmeHostingController or UIHostingConfiguration.",
                                variant: .detail,
                                tone: .secondary
                            )
                        },
                    ],
                    expanded: $expanded
                )

                AcmeTable(
                    label: "Client targets",
                    columns: [
                        TableColumn(key: "name", title: "Client", sortable: true, minWidth: 120),
                        TableColumn(key: "input", title: "Input", minWidth: 80),
                        TableColumn(key: "count", title: "Components", sortable: true, numeric: true, minWidth: 110),
                    ],
                    rows: [
                        TableRow(id: "ios", cells: ["name": "SwiftUI", "input": "Touch", "count": "47"]),
                        TableRow(id: "flutter", cells: ["name": "Flutter", "input": "Touch", "count": "47"]),
                        TableRow(id: "web", cells: ["name": "React", "input": "Pointer", "count": "46"]),
                    ],
                    sort: sort,
                    onSortChange: { sort = $0 }
                )

                AcmeTable(
                    label: "Releases",
                    columns: [
                        TableColumn(key: "version", title: "Version"),
                        TableColumn(key: "date", title: "Date", minWidth: 130),
                        TableColumn(key: "state", title: "State"),
                        TableColumn(key: "downloads", title: "Downloads", numeric: true),
                    ],
                    rows: (1...30).map { number in
                        TableRow(
                            id: "\(number)",
                            cells: [
                                "version": "1.\(30 - number).0", "date": "Week \(number)",
                                "state": "Stable", "downloads": "\(number * 120)",
                            ])
                    },
                    stickyHeader: true,
                    stickyFirstColumn: true
                )
                .frame(height: theme.space.s16 * 4)

                // Rows to press, whose state and action the app draws.
                AcmeTable(
                    label: "Services",
                    columns: [
                        TableColumn(key: "name", title: "Service"),
                        TableColumn(key: "state", title: "State", custom: true),
                        TableColumn(key: "action", title: "Action", custom: true),
                    ],
                    rows: [("Gateway", "Running"), ("Mail", "Stopped"), ("Search", "Failing")].map {
                        TableRow(id: $0.0, cells: ["name": $0.0, "state": $0.1])
                    },
                    reorderableColumns: true,
                    onRowPress: { _ in },
                    renderCell: { cell in
                        if cell.column == "state" {
                            AcmeBadge(
                                cell.value,
                                tone: cell.value == "Running"
                                    ? .success : cell.value == "Failing" ? .danger : .neutral,
                                dot: true)
                        } else {
                            AcmeButton("Restart", size: .sm) {}
                        }
                    }
                )
            }
        }
    }
}
