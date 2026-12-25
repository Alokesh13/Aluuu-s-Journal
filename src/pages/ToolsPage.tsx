import { HeaderBar } from "../components/shell/HeaderBar";
import { ChecklistTool, LotSizeTool, PnlPercentTool } from "../components/dashboard/ToolsRow";

/** The three quick tools: sizing, return and the pre-trade check. */
export function ToolsPage() {
  return (
    <>
      <HeaderBar title="Tools" />
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        <div className="grid gap-3 @min-[52rem]/main:max-w-5xl @min-[52rem]/main:grid-cols-2">
          <LotSizeTool />
          <PnlPercentTool />
        </div>
        <div className="grid @min-[52rem]/main:max-w-5xl">
          <ChecklistTool />
        </div>
      </div>
    </>
  );
}
