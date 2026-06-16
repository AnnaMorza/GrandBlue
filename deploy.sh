#!/bin/bash
set -ea
export XDG_RUNTIME_DIR="/run/user/$(id -u gitlab-runner)"
SYSTEMD_USER_DIR=$HOME/.config/systemd/user
WWW_DIR=/var/www/grandblue
ENV_FILE=$HOME/.grandblue.env
[ -d "$PWD/venv" ] || uv venv $PWD/venv
PYTHON_PATH=$PWD/venv/bin/python
SITES_AVAILABLE=$HOME/sites-available
mkdir -p $SYSTEMD_USER_DIR/
update_service() {
    uv pip install --python $PYTHON_PATH -r ./$1/requirements.txt
    cd $PWD/$1
    envsubst < $PWD/$1.service > $SYSTEMD_USER_DIR/$1.service
    cd ..
    systemctl --user daemon-reload
    systemctl --user restart $1
    systemctl --user enable $1
}

exclude() {
    for v; do declare -g -x "$v=\$$v"; done
}


mkdir -p $SITES_AVAILABLE
mkdir -p $WWW_DIR

rsync -rlpDv --delete --no-perms --no-owner --no-group $PWD/frontend/ $WWW_DIR

exclude uri host remote_addr proxy_add_x_forwarded_for scheme # or specify needed in envsubst
envsubst < $PWD/grandblue-nginx.conf > $SITES_AVAILABLE/grandblue-nginx.conf

update_service backend
update_service ml
