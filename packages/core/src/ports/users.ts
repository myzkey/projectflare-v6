/** A person as ProjectFlare knows them: Cloudflare Access gives the email, the rest is theirs to set. */
export type UserProfile = {
  id: string;
  email: string;
  name: string;
};

export type UserRepository = {
  /**
   * Records a sign-in. A new user is created with `id` and `name`; a known one keeps their id and name
   * (they may have renamed themselves), and their Access group is updated. Resolves to the stored user.
   */
  recordSignIn(input: { id: string; email: string; name: string; group: string | null }): Promise<UserProfile>;
  updateName(userId: string, name: string): Promise<void>;
};

export type UserUseCasePorts = {
  users: UserRepository;
};
