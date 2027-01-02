import { compile, type Team, type Request, type Result } from "./arm";
import { assess, snapshot, type Order, type Policy } from "./guardrails";

export interface SettlementAdapter {
  settle(
    team: Team,
    history: Result[],
    request: Request,
    policy: Policy,
    approval?: Order[],
  ): Promise<Result>;
}
export class PolicyError extends Error {}
export class LocalArmAdapter implements SettlementAdapter {
  async settle(
    team: Team,
    history: Result[],
    request: Request,
    policy: Policy,
    approval?: Order[],
  ) {
    if (request.kind === "Payout") {
      const orders = snapshot(request.jobs, team);
      const decision = assess(
        policy,
        orders,
        team,
        history.map((r) => r.entry),
        new Date(),
        request.sender,
      );
      if (decision.state === "blocked") throw new PolicyError(decision.reason);
      if (
        approval &&
        (orders.length !== approval.length ||
          orders.some(({ worker, address, task, amount }, i) => {
            const signed = approval[i];
            return (
              !signed ||
              worker !== signed.worker ||
              address !== signed.address ||
              task !== signed.task ||
              String(amount) !== String(signed.amount)
            );
          }))
      )
        throw new PolicyError("Approval no longer matches the batch.");
      if (decision.state === "review" && !approval)
        throw new PolicyError("Human approval required.");
      return compile(team, history, {
        kind: "Payout",
        jobs: orders,
        sender: request.sender,
      });
    }
    return compile(team, history, request);
  }
}
export class LiveAnomaPayAdapter implements SettlementAdapter {
  constructor(
    private config: {
      backend?: string;
      indexer?: string;
      credentials?: string;
    } = {},
  ) {}
  check(): never {
    const { backend, indexer, credentials } = this.config;
    if (!backend?.trim() || !indexer?.trim() || !credentials?.trim())
      throw Error(
        "Live settlement blocked. Heliax backend URL, indexer URL and credentials are required.",
      );
    throw Error(
      "Live settlement blocked. This build has no verified live connector.",
    );
  }
  async settle(): Promise<never> {
    return this.check();
  }
}
