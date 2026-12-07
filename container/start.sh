#!/bin/sh
# Writes the runtime configuration of the game, then starts nginx.
# Only known languages, so nothing else ends up in the JSON file.
case "$GAME_LANG" in
    en | de | "") ;;
    *)
        echo "Unknown GAME_LANG '$GAME_LANG', using the browser language" >&2
        GAME_LANG=""
        ;;
esac
# GAME_DEV_MODE=true shows all bonus levels and the diploma, for testing.
if [ "$GAME_DEV_MODE" = "true" ]; then
    DEV_MODE=true
else
    DEV_MODE=false
fi
mkdir -p /tmp/oh-my-git
echo "{\"language\": \"${GAME_LANG}\", \"devMode\": ${DEV_MODE}}" > /tmp/oh-my-git/config.json
exec nginx -g "daemon off;"
