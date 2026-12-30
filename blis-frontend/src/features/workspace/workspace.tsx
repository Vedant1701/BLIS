"use client";
import React from "react";
import {
  navigation,
  Role,
  Route,
  roleLabels,
  routeHref,
} from "@/config/navigation";
import { Badge, Button, Icon, Notice, Panel } from "@/shared/ui";
import {
  ChatScreen,
  ChatMessage,
  Lookup,
  SourceContent,
} from "@/features/legal-chat";
import {
  DraftingScreen,
  ResearchScreen,
  RightsScreen,
  UploadScreen,
} from "@/features/legal-tools";
import { AdvocatesScreen } from "@/features/advocates";
import {
  Activity,
  ActivityList,
  CasesScreen,
  ProfileScreen,
  SettingsScreen,
} from "@/features/account";
import { AdminScreen } from "@/features/admin";
import { notifications, type Portal, type Update } from "./portal";
import { api, ApiError, type Snapshot } from "./api";
const tools = [
  {
    id: "chat",
    icon: "chat",
    title: "AI legal assistant",
    desc: "Ask questions in plain language and inspect source information.",
    color: "blue",
  },
  {
    id: "statutory-mapping",
    icon: "swap",
    title: "Statutory mapping",
    desc: "Explore legacy and newer Indian statute families.",
    color: "purple",
  },
  {
    id: "precedents",
    icon: "search",
    title: "Precedent search",
    desc: "Search selected judgments by word or phrase.",
    color: "teal",
  },
  {
    id: "drafting",
    icon: "pen",
    title: "Document drafting",
    desc: "Prepare a preliminary document outline.",
    color: "gold",
  },
  {
    id: "judgments",
    icon: "book",
    title: "Judgment summary",
    desc: "Preview facts, legal issues and decisions.",
    color: "purple",
  },
  {
    id: "advocates",
    icon: "users",
    title: "Find an advocate",
    desc: "Search by city and practice or check your requests.",
    color: "teal",
  },
];
type Modal = { title: string; body: string; source?: ChatMessage };
type State = {
  route: Route;
  messages: ChatMessage[];
  bookmarks: Snapshot["bookmarks"];
  activity: Activity[];
  mobile: boolean;
  dark: boolean;
  language: string;
  modal: Modal | null;
  toast: string;
  failed: boolean;
  search: string;
  searchOpen: boolean;
  portal: Portal;
  authOpen: boolean;
  name: string;
  email_verified: boolean;
};
export class Workspace extends React.Component<
  {
    initial: Snapshot;
    expired: () => void;
    initialRoute: Route;
    navigate: (href: string) => void;
  },
  State
> {
  state: State = {
    route: this.props.initialRoute,
    messages: this.props.initial.messages,
    bookmarks: this.props.initial.bookmarks,
    activity: this.props.initial.activity,
    mobile: false,
    dark: this.props.initial.user.dark,
    language: this.props.initial.user.language,
    modal: null,
    toast: "",
    failed: false,
    search: "",
    searchOpen: false,
    authOpen: false,
    name: this.props.initial.user.name,
    email_verified: this.props.initial.user.email_verified,
    portal: this.props.initial.portal,
  };
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private modalElement: HTMLDialogElement | null = null;
  private setModalRef = (element: HTMLDialogElement | null) => {
    this.modalElement = element;
  };
  componentDidMount() {
    window.addEventListener("keydown", this.key);
  }
  componentWillUnmount() {
    window.removeEventListener("keydown", this.key);
    clearTimeout(this.toastTimer);
  }
  componentDidUpdate(
    prev: Readonly<{ initialRoute: Route; navigate: (href: string) => void }>,
    old: Readonly<State>,
  ) {
    if (
      prev.initialRoute.role !== this.props.initialRoute.role ||
      prev.initialRoute.page !== this.props.initialRoute.page
    ) {
      this.setState({
        route: this.props.initialRoute,
        mobile: false,
        searchOpen: false,
      });
    }
    const dialog = this.modalElement;
    if (dialog) {
      if ((this.state.modal || this.state.authOpen) && !dialog.open)
        dialog.showModal();
      else if (!this.state.modal && !this.state.authOpen && dialog.open)
        dialog.close();
    }
  }
  key = (e: KeyboardEvent) => {
    if (e.key === "Escape")
      this.setState({
        modal: null,
        searchOpen: false,
        mobile: false,
        authOpen: false,
      });
  };
  go = (page: string, role: Role = this.state.route.role) => {
    this.setState({
      route: { role, page },
      mobile: false,
      searchOpen: false,
      search: "",
    });
    this.props.navigate(routeHref(role, page));
  };
  notify = (toast: string, failed = false) => {
    clearTimeout(this.toastTimer);
    this.setState({ toast, failed });
    this.toastTimer = setTimeout(() => this.setState({ toast: "" }), 3500);
  };
  open = (title: string, body: string) =>
    this.setState({ modal: { title, body } });
  private pending = false;
  private async save<T>(
    path: string,
    method: string,
    body: unknown,
    commit: (data: T) => void,
    success: string,
  ) {
    if (this.pending) {
      this.notify("Please wait for the previous save.", true);
      return false;
    }
    this.pending = true;
    try {
      const user = this.props.initial.user;
      const data = await api<T>(
        "workspace/" + user.role + "/" + path,
        method,
        body,
        user.id,
      );
      commit(data);
      if (success) this.notify(success);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) this.props.expired();
      else this.notify((e as Error).message, true);
      return false;
    } finally {
      this.pending = false;
    }
  }
  add = (title: string, body?: string) =>
    this.save<Activity>(
      body === undefined ? "cases" : "drafts",
      "POST",
      { title, body },
      (item) => this.setState((s) => ({ activity: [item, ...s.activity] })),
      "Saved to your account",
    );
  update: Update = (path, data, success) =>
    this.save<Portal>(
      path,
      "POST",
      data,
      (portal) => this.setState({ portal }),
      success,
    );
  refresh = (show = false) =>
    this.save<Portal>(
      "portal",
      "GET",
      undefined,
      (portal) => {
        this.setState({ portal });
        if (show)
          this.open(
            "Notifications",
            notifications(this.state.route.role, portal) ||
              "No recent updates.",
          );
      },
      show ? "" : "Records refreshed",
    );
  changeCase = (item: Activity, data?: object) =>
    this.save<Activity>(
      "cases/" + item.id + (data ? "" : "?revision=" + item.revision),
      data ? "PUT" : "DELETE",
      data,
      (next) =>
        this.setState((s) => ({
          activity: data
            ? s.activity.map((x) => (x.id === item.id ? next : x))
            : s.activity.filter((x) => x.id !== item.id),
        })),
      data ? "Case updated" : "Case deleted",
    );
  preferences = (dark: boolean, language: string) =>
    this.save<{ dark: boolean; language: string }>(
      "preferences",
      "PUT",
      { dark, language },
      (prefs) => this.setState(prefs),
      "Preferences saved",
    );
  signOut = async () => {
    try {
      await api("logout", "POST");
      this.props.expired();
    } catch {
      this.setState({ authOpen: false });
      this.notify("Sign out failed. Please retry.", true);
    }
  };
  link = (
    page: string,
    label: React.ReactNode,
    className: string = "text-link",
    role: Role = this.state.route.role,
  ) => (
    <a
      className={className}
      href={routeHref(role, page)}
      onClick={(e) => {
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          this.go(page, role);
        }
      }}
    >
      {label}
    </a>
  );
  dashboard() {
    const { role } = this.state.route;
    const citizen = role === "citizen";
    const { portal } = this.state;
    const primary =
      role === "advocate" ? "research" : role === "admin" ? "users" : "chat";
    const current = citizen
      ? tools
      : navigation[role]
          .filter((x) => x.id !== "dashboard" && x.id !== "settings")
          .slice(0, 6)
          .map((x) => ({
            id: x.id,
            icon: x.icon,
            title: x.label,
            desc: "Explore the " + x.label.toLowerCase() + " workspace.",
            color: "blue",
          }));
    return (
      <>
        <header className="welcome">
          <div>
            <div className="eyebrow">
              <span className="live-dot" /> {roleLabels[role].toUpperCase()}{" "}
              WORKSPACE
            </div>
            <h1>Welcome, {this.state.name}.</h1>
            <p>
              {citizen
                ? "Understand your rights. Find your next step."
                : role === "advocate"
                  ? "Research, organize and prepare with confidence."
                  : "Manage the legal information workspace."}
            </p>
          </div>
          <Badge tone="blue">
            <Icon name="shield" size={15} /> Academic prototype
          </Badge>
        </header>
        <section className="hero">
          <div className="hero-copy">
            <div className="hero-kicker">
              <Icon name="spark" size={16} />{" "}
              {citizen
                ? "LEGAL INFORMATION, SIMPLIFIED"
                : "BLIS PROFESSIONAL WORKSPACE"}
            </div>
            <h2>
              {citizen ? (
                <>
                  The law, made
                  <br />
                  more accessible.
                </>
              ) : role === "advocate" ? (
                <>
                  A smarter legal
                  <br />
                  research workspace.
                </>
              ) : (
                <>
                  Governance with
                  <br />
                  clarity and control.
                </>
              )}
            </h2>
            <p>
              {citizen
                ? "Explore legal information, prepare preliminary documents and find the right resources — all in one place."
                : "Explore dedicated tools and structured workflows in a single, accessible interface."}
            </p>
            {this.link(
              primary,
              <>
                {citizen
                  ? "Ask a legal question"
                  : role === "advocate"
                    ? "Start legal research"
                    : "Manage users"}{" "}
                <Icon name="arrow" size={19} />
              </>,
              "btn hero-button",
            )}
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit one" />
            <div className="orbit two" />
            <div className="orbit three" />
            <div className="hero-scale">
              <Icon name="scale" size={128} />
            </div>
            <div className="orbit-tag tag-top">
              <Icon name="book" size={16} /> Legal sources
            </div>
            <div className="orbit-tag tag-bottom">
              <Icon name="shield" size={16} /> Evidence-first
            </div>
          </div>
        </section>
        <div className="stats-grid">
          {(citizen
            ? [
                ["chat", "Questions sent", String(this.state.messages.length)],
                [
                  "folder",
                  "Activity records",
                  String(this.state.activity.length),
                ],
                ["clock", "Requests", String(portal.requests.length)],
              ]
            : role === "advocate"
              ? [
                  [
                    "folder",
                    "Activity records",
                    String(this.state.activity.length),
                  ],
                  [
                    "chat",
                    "Pending inquiries",
                    String(
                      portal.requests.filter((r) => r.status === "Pending")
                        .length,
                    ),
                  ],
                  [
                    "users",
                    "Clients",
                    String(
                      new Set(
                        portal.requests
                          .filter((r) =>
                            ["Accepted", "Completed"].includes(r.status),
                          )
                          .map((r) => r.client),
                      ).size,
                    ),
                  ],
                ]
              : [
                  ["users", "Accounts", String(portal.accounts.length)],
                  [
                    "shield",
                    "Reviews pending",
                    String(
                      (portal.applications?.length ?? 0) +
                        portal.directory.filter((r) => r.listing === "Pending")
                          .length,
                    ),
                  ],
                  [
                    "book",
                    "Indexed provisions",
                    String(
                      portal.sources.reduce((sum, r) => sum + r.sections, 0),
                    ),
                  ],
                ]
          ).map(([icon, title, value]) => (
            <div key={title} className="stat">
              <span className="icon-tile">
                <Icon name={icon} />
              </span>
              <div>
                <small>{title}</small>
                <strong>{value}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className="section-head dashboard-section">
          <div>
            <h2>
              {citizen ? "Explore legal tools" : "Explore your workspace"}
            </h2>
            <p className="muted">Choose a tool to get started.</p>
          </div>
        </div>
        <div className="card-grid">
          {current.map((x) => (
            <a
              className="tool-card"
              key={x.id}
              href={routeHref(role, x.id)}
              onClick={(e) => {
                e.preventDefault();
                this.go(x.id);
              }}
            >
              <div className="section-head">
                <span className={"icon-tile " + x.color}>
                  <Icon name={x.icon} size={23} />
                </span>
                <Icon name="arrow" size={19} />
              </div>
              <h3>{x.title}</h3>
              <p>{x.desc}</p>
            </a>
          ))}
        </div>
        {role !== "admin" && (
          <Panel className="activity-panel">
            <div className="section-head">
              <div>
                <h2>Recent activity</h2>
                <p className="muted">Your saved cases and drafts.</p>
              </div>
              {this.link(
                "cases",
                <>
                  View all <Icon name="arrow" size={16} />
                </>,
              )}
            </div>
            <ActivityList
              items={this.state.activity.slice(0, 3)}
              onSelect={this.open}
            />
          </Panel>
        )}
        <Notice>
          BLIS provides educational information, not formal legal
          representation. This academic prototype uses illustrative data.
        </Notice>
      </>
    );
  }
  screen() {
    const { page, role } = this.state.route;
    const props = {
      portal: this.state.portal,
      update: this.update,
      refresh: () => {
        void this.refresh();
      },
    };
    switch (page) {
      case "dashboard":
        return this.dashboard();
      case "research":
      case "chat":
        return (
          <ChatScreen
            messages={this.state.messages}
            topics={this.props.initial.topics}
            bookmarks={this.state.bookmarks}
            change={(item, remove) =>
              this.save<{ bookmarks: Snapshot["bookmarks"] }>(
                "reading-list",
                remove ? "DELETE" : "PUT",
                item,
                (x) => this.setState(x),
                remove ? "Citation removed" : "Citation saved",
              )
            }
            advocate={role === "advocate"}
            revision={this.props.initial.researchRevision}
            passagesReady={this.props.initial.passagesReady}
            defaultLanguage={this.state.language}
            onSend={(q, language, context) =>
              this.save<Lookup>(
                role === "advocate" ? "search" : "messages",
                "POST",
                { question: q, language, context },
                (data) =>
                  this.setState((s) => ({
                    messages: [...s.messages, { ...data, question: q }],
                  })),
                role === "advocate" ? "Search complete" : "Question saved",
              )
            }
            onClear={() => {
              if (role === "advocate") {
                this.setState({ messages: [] });
                return;
              }
              if (
                this.state.messages.length &&
                window.confirm("Delete the saved chat and start again?")
              )
                void this.save(
                  "messages",
                  "DELETE",
                  undefined,
                  () => this.setState({ messages: [] }),
                  "Chat cleared",
                );
            }}
            onSource={(message) =>
              this.setState({
                modal: {
                  title: "Source information",
                  body: "",
                  source: message,
                },
              })
            }
          />
        );
      case "drafting":
        return (
          <DraftingScreen
            templates={this.state.portal.templates.map((x) => x.name)}
            onSaved={this.add}
          />
        );
      case "judgments":
      case "documents":
        return <UploadScreen key={page} kind={page} />;
      case "statutory-mapping":
      case "precedents":
        return (
          <ResearchScreen key={page} mapping={page === "statutory-mapping"} />
        );
      case "rights":
        return <RightsScreen onSelect={this.open} />;
      case "advocates":
      case "inquiries":
        return <AdvocatesScreen {...props} advocate={role === "advocate"} />;
      case "cases":
        return (
          <CasesScreen
            items={this.state.activity}
            onSelect={this.open}
            onAdd={this.add}
            change={this.changeCase}
          />
        );
      case "settings":
        return (
          <SettingsScreen
            name={this.state.name}
            email={this.props.initial.user.email}
            verified={this.state.email_verified}
            rename={(name) =>
              this.save<{ name: string }>(
                "identity",
                "PUT",
                { name },
                (x) => this.setState(x),
                "Name updated",
              )
            }
            confirmCode={(code) =>
              this.save<{ email_verified: boolean }>(
                "verify",
                "POST",
                { code },
                (x) => this.setState(x),
                "Email verified",
              )
            }
            role={role}
            language={this.state.language}
            theme={this.state.dark}
            onLanguage={(language) =>
              this.preferences(this.state.dark, language)
            }
            onTheme={(dark) => this.preferences(dark, this.state.language)}
            onReset={() => {
              if (
                window.confirm(
                  "Permanently delete your saved cases, drafts, chat and citations?",
                )
              )
                void this.save(
                  "history",
                  "DELETE",
                  undefined,
                  () =>
                    this.setState({
                      messages: [],
                      activity: [],
                      bookmarks: [],
                    }),
                  "History cleared",
                );
            }}
          />
        );
      case "profile":
        return (
          <ProfileScreen
            {...props}
            name={this.state.name}
            onSave={(data) =>
              this.save<{ portal: Portal }>(
                "profile",
                "PUT",
                data,
                ({ portal }) => this.setState({ portal }),
                "Profile saved",
              )
            }
          />
        );
      default:
        return (
          <AdminScreen key={page} page={page} {...props} open={this.open} />
        );
    }
  }
  render() {
    const { role, page } = this.state.route;
    const items = navigation[role];
    const groups = Array.from(new Set(items.map((x) => x.group)));
    const found = items.filter((x) =>
      x.label.toLowerCase().includes(this.state.search.toLowerCase()),
    );
    return (
      <div className={"workspace " + (this.state.dark ? "dark-mode" : "")}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {this.state.mobile && (
          <button
            aria-label="Close navigation overlay"
            className="mobile-overlay"
            onClick={() => this.setState({ mobile: false })}
          />
        )}
        <aside
          className={"sidebar " + (this.state.mobile ? "mobile-open" : "")}
        >
          <a
            href={routeHref(role, "dashboard")}
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              this.go("dashboard");
            }}
          >
            <span className="brand-mark">
              <Icon name="scale" size={27} />
            </span>
            <span>
              <strong>
                BLIS<span>.</span>
              </strong>
              <small>BHARAT LEGAL INTELLIGENCE</small>
            </span>
          </a>
          <div className="workspace-label">
            <span className="role-indicator" />
            <div>
              <b>{roleLabels[role]} workspace</b>
              <small>Signed in</small>
            </div>
          </div>
          <nav aria-label="Main navigation">
            {groups.map((g) => (
              <div className="nav-group" key={g}>
                <div className="nav-label">{g}</div>
                {items
                  .filter((x) => x.group === g)
                  .map((x) => (
                    <a
                      key={x.id}
                      href={routeHref(role, x.id)}
                      aria-current={x.id === page ? "page" : undefined}
                      className={"nav-link " + (x.id === page ? "active" : "")}
                      onClick={(e) => {
                        e.preventDefault();
                        this.go(x.id);
                      }}
                    >
                      <Icon name={x.icon} size={19} />
                      <span>{x.label}</span>
                      {x.id === page && <span className="nav-dot" />}
                    </a>
                  ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="help-box">
              <Icon name="shield" size={20} />
              <div>
                <b>Privacy-first design</b>
                <small>Use fictional information only.</small>
              </div>
            </div>
            <button
              className="account"
              onClick={() => this.setState({ authOpen: true })}
            >
              <span className="avatar">
                {this.state.name.slice(0, 1).toUpperCase()}
              </span>
              <span>
                <b>{this.state.name}</b>
                <small>Account settings</small>
              </span>
              <Icon name="chevron" size={16} />
            </button>
          </div>
        </aside>
        <div className="main-shell">
          <header className="topbar">
            <button
              className="icon-btn mobile-toggle"
              aria-label="Open navigation"
              onClick={() => this.setState({ mobile: true })}
            >
              <Icon name="menu" />
            </button>
            <div className="breadcrumbs">
              <span>Workspace</span>
              <Icon name="chevron" size={15} />
              <b>{items.find((x) => x.id === page)?.label}</b>
            </div>
            <div className="top-actions">
              <div className="global-search">
                <button
                  className="global-search-button"
                  onClick={() =>
                    this.setState((s) => ({ searchOpen: !s.searchOpen }))
                  }
                >
                  <Icon name="search" size={19} />
                  <span>Find a tool</span>
                  <kbd>Search</kbd>
                </button>
                {this.state.searchOpen && (
                  <div className="search-popover">
                    <input
                      autoFocus
                      aria-label="Search tools"
                      placeholder="Search tools…"
                      value={this.state.search}
                      onChange={(e) =>
                        this.setState({ search: e.target.value })
                      }
                    />
                    {found.map((x) => (
                      <button key={x.id} onClick={() => this.go(x.id)}>
                        <Icon name={x.icon} size={17} />
                        {x.label}
                      </button>
                    ))}
                    {!found.length && <p>No matching tools</p>}
                  </div>
                )}
              </div>
              <button
                className="icon-btn language-button"
                aria-label="Language settings"
                onClick={() => this.go("settings")}
              >
                <Icon name="globe" size={21} />
                <span>EN</span>
              </button>
              <button
                className="icon-btn notification"
                aria-label="Notifications"
                onClick={() => void this.refresh(true)}
              >
                <Icon name="bell" size={21} />
                {notifications(role, this.state.portal) && <i />}
              </button>
              <span className="top-separator" />
              <button
                className="avatar top-avatar"
                aria-label="My account"
                onClick={() => this.setState({ authOpen: true })}
              >
                {this.state.name.slice(0, 1).toUpperCase()}
              </button>
            </div>
          </header>
          <main
            id="main"
            className={"main-content " + (page === "chat" ? "chat-page" : "")}
          >
            {this.screen()}
            <footer className="footer">
              <span>© BLIS · Academic prototype</span>
              <button
                onClick={() =>
                  this.open(
                    "About BLIS",
                    "Bharat Legal Intelligence System is an academic legal-information prototype. Check section references against India Code and later amendments. Only use fictional case data.",
                  )
                }
              >
                About & disclaimer
              </button>
            </footer>
          </main>
        </div>
        {this.state.toast && (
          <div role="status" className="toast">
            <Icon name={this.state.failed ? "info" : "check"} size={19} />
            {this.state.toast}
          </div>
        )}
        <dialog
          ref={this.setModalRef}
          className="modal"
          onCancel={() => this.setState({ modal: null, authOpen: false })}
        >
          <div className="modal-inner">
            <div className="section-head">
              <h2>
                {this.state.authOpen ? "My account" : this.state.modal?.title}
              </h2>
              <button
                className="icon-btn"
                aria-label="Close dialog"
                onClick={() => this.setState({ modal: null, authOpen: false })}
              >
                <Icon name="close" />
              </button>
            </div>
            {this.state.authOpen ? (
              <>
                <p>
                  {this.props.initial.user.email} · {roleLabels[role]}
                </p>
                <Button onClick={this.signOut}>Sign out</Button>
              </>
            ) : this.state.modal?.source ? (
              <SourceContent
                message={this.state.modal.source}
                followUp={
                  this.props.initial.evidenceReady
                    ? async (data) => {
                        const user = this.props.initial.user;
                        const response = await api<{
                          result: { excerpt: string } | null;
                        }>(
                          "workspace/" + user.role + "/evidence",
                          "POST",
                          data,
                          user.id,
                        );
                        return response.result?.excerpt ?? "";
                      }
                    : undefined
                }
              />
            ) : (
              <p>{this.state.modal?.body}</p>
            )}
          </div>
        </dialog>
      </div>
    );
  }
}
