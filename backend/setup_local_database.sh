#!/bin/bash
set -e

set -a
source .env
set +a

DB_DIR="pg"

usage() {
    echo "Usage: $0 -u <db_user> -p <db_password> -n <db_name> [-d <db_path>]"
    echo "  -u : Database user name (Required)"
    echo "  -p : Database password (Required)"
    echo "  -n : Database name (Required)"
    echo "  -d : Database directory path (Optional, defaults to 'pg')"
    echo "  -h : Display this help message"
    exit 1
}

while getopts "u:p:n:d:h" opt; do
    case ${opt} in
        u ) DB_USER=$OPTARG ;;
        p ) DB_PASSWORD=$OPTARG ;;
        n ) DB_NAME=$OPTARG ;;
        d ) DB_DIR=$OPTARG ;;
        h ) usage ;;
        \? ) usage ;;
    esac
done

if [ -z "$DB_USER" ] || [ -z "$DB_PASSWORD" ] || [ -z "$DB_NAME" ]; then
    echo "Error: Missing required arguments." >&2
    usage
fi
initdb -D "$DB_DIR"
mkdir -p "$DB_DIR/pg_socket"

cat << EOF > "$DB_DIR/pg_hba.conf"
local    all           ${USER}       peer
local    ${DB_NAME}    ${DB_USER}    scram-sha-256
EOF
echo "listen_addresses = ''" >> "$DB_DIR/postgresql.conf"
echo "unix_socket_directories = 'pg_socket'" >> "$DB_DIR/postgresql.conf"
postgres --single -D $DB_DIR postgres <<EOF
CREATE DATABASE $DB_NAME;
CREATE USER $DB_USER WITH ENCRYPTED PASSWORD '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;
EOF
postgres --single -D $DB_DIR "$DB_NAME" <<EOF
GRANT ALL ON SCHEMA public TO $DB_USER;
EOF
echo "Run with: postgres -D $DB_DIR"
echo "Connection url: postgresql+asyncpg://$DB_USER:$DB_PASSWORD@/$DB_NAME?host=$PWD/$DB_DIR/pg_socket"
