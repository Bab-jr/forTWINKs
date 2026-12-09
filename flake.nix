{
  description = "Basically just my dev environment, its okay to ignore if yall don't use nix";

  inputs.nixpkgs.url = "github:NixOs/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
  let

    system = "x86_64-linux";
    pkgs = nixpkgs.legacyPackages.${system};

  in {

    devShells.${system} = let
      python = pkgs.python312.withPackages (ps: with ps; [

        django
        psycopg
        psycopg-pool
        djangorestframework
        django-cors-headers
        python-dotenv
        gunicorn
        djangorestframework-simplejwt
        djangorestframework-stubs

      ]);

      postgres = pkgs.postgresql_16;

      pgStart = pkgs.writeShellScriptBin "pg-start" ''
        PGDATA="''${PGDATA:-$PWD/.pgdata}"
        PGHOST="''${PGHOST:-$PWD/.pgsocket}"
        PGDATABASE="''${PGDATABASE:-app}"
        export PGDATA PGHOST PGDATABASE

        if [ ! -f "$PGDATA/PG_VERSION" ]; then
          initdb -D "$PGDATA" -E UTF8 --no-locale -A trust
        fi
        mkdir -p "$PGHOST"
        opts="-k $PGHOST -c listen_addresses="
        pg_ctl -D "$PGDATA" -l "$PGDATA/postgres.log" -o "$opts" start
        createdb "$PGDATABASE" 2>/dev/null || true
      '';

      pgStop = pkgs.writeShellScriptBin "pg-stop" ''
        PGDATA="''${PGDATA:-$PWD/.pgdata}"
        pg_ctl -D "$PGDATA" stop
      '';

    in {

      default = pkgs.mkShell {
        packages = [
          pkgs.nodejs_22
          pkgs.pnpm
          pkgs.typescript-language-server

          python

          postgres
          pgStart
          pgStop
        ];

        shellHook = ''
          export PGDATA="$PWD/.pgdata"
          export PGHOST="$PWD/.pgsocket"
          export PGDATABASE="app"
          export PGUSER="$(id -un)"
          export PGPASSWORD=""
          export DATABASE_URL="postgresql:///$PGDATABASE?host=$PGHOST"

          echo "Node $(node -v) | $(python --version) | $(postgres --version)"
          echo "pg-start / pg-stop to manage the local Postgres"
        '';
      };
    };
  };
}
