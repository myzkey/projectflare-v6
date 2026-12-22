import type { Env } from "../../infrastructure/cloudflare/env";
import type { ApiRoute, RequestAccess } from "./access-control";

/** What a route's handler gets: the request, and the parameters named in its route ("/api/tasks/:taskId"). */
export type RouteContext = {
  request: Request;
  env: Env;
  access: RequestAccess;
  params: Record<string, string>;
  url: URL;
};

export type RouteHandler = (context: RouteContext) => Promise<Response>;

/** Handlers for some of the routes in the access table; the worker checks that together they cover all of them. */
export type RouteHandlers = Partial<Record<ApiRoute, RouteHandler>>;
