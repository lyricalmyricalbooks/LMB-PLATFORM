// Clear "Where am I?" breadcrumbs for nested Settings, Stockroom, and grouped Website pages.
// Every page has one, top-level pages a short "Admin › Orders", so the title sits at the same height wherever you go.

export type TrailCrumb = { label: string; onClick?: () => void };

export type TrailContext = {
  activeTab: string;
  pageTitle: string;
  selectedOrder: boolean;
  isSettingsPage: boolean;
  settingsChildLabel?: string;
  onStockroomPage: boolean;
  stockroomGroupLabel?: string;
  stockroomGroupFirstPage?: string;
  websiteGroupLabel?: string;
  websiteGroupFirstPage?: string;
  goToOverview: () => void;
  clearSelectedOrder: () => void;
  openSettingsHome: () => void;
  openStockroomHome: () => void;
  openStockroomPage: (page: string) => void;
  openWebsitePage: (page: string) => void;
};

export function buildAdminTrail(ctx: TrailContext): TrailCrumb[] {
  const trail: TrailCrumb[] = [{ label: "Admin", onClick: ctx.goToOverview }];

  if (ctx.selectedOrder && ctx.activeTab !== "orders") {
    trail.push({ label: "Orders", onClick: ctx.clearSelectedOrder }, { label: "Order detail" });
    return trail;
  }

  if (ctx.isSettingsPage && ctx.settingsChildLabel) {
    trail.push({ label: "Settings", onClick: ctx.openSettingsHome }, { label: ctx.settingsChildLabel });
    return trail;
  }

  if (ctx.onStockroomPage) {
    trail.push({ label: "Stockroom", onClick: ctx.openStockroomHome });
    if (ctx.stockroomGroupLabel && ctx.stockroomGroupFirstPage && ctx.stockroomGroupLabel !== ctx.pageTitle) {
      trail.push({
        label: ctx.stockroomGroupLabel,
        onClick: () => ctx.openStockroomPage(ctx.stockroomGroupFirstPage!),
      });
    }
    trail.push({ label: ctx.pageTitle });
    return trail;
  }

  if (ctx.websiteGroupLabel && ctx.websiteGroupFirstPage && ctx.websiteGroupLabel !== ctx.pageTitle) {
    trail.push(
      { label: ctx.websiteGroupLabel, onClick: () => ctx.openWebsitePage(ctx.websiteGroupFirstPage!) },
      { label: ctx.pageTitle },
    );
    return trail;
  }

  trail.push({ label: ctx.pageTitle });
  return trail;
}
