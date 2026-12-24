UPDATE authn."account"
   SET "accessToken" = NULL,
       "refreshToken" = NULL,
       "idToken" = NULL,
       "accessTokenExpiresAt" = NULL,
       "refreshTokenExpiresAt" = NULL
 WHERE num_nonnulls("accessToken", "refreshToken", "idToken", "accessTokenExpiresAt", "refreshTokenExpiresAt") > 0;
