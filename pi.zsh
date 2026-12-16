# Source from interactive Zsh. Only the shell function wraps Pi.
pi() {
  emulate -L zsh
  local root=$HOME/.pi choice folder=${PWD:A} marker answer arg
  local -i custom=0 interactive_call=1
  [[ -t 0 && -t 1 ]] || interactive_call=0
  for arg in "$@"; do
    case $arg in
      --) break ;;
      --agent-dir|--agent-dir=*) custom=1 ;;
      -p|--print|--mode|--mode=*) interactive_call=0 ;;
    esac
  done

  case $1 in
    work|personal)
      if (( custom )); then
        print -u2 'Do not combine --agent-dir with a profile.'
        return 1
      fi
      choice=$1
      shift ;;
    --version|-v|--help|-h) command pi "$@"; return $? ;;
    *)
      if (( custom )); then
        command pi "$@"
        return $?
      fi
      # Mirror absolute paths locally. Prefix each component to avoid
      # collisions with the marker, even for folders named "profile".
      local base=$root/profile-folders target=$folder
      while true; do
        marker=$base/${folder//\//\/d}/profile
        if [[ -f $marker && $1 != profile ]]; then
          IFS= read -r choice < "$marker" || return 1
          [[ $choice == work || $choice == personal ]] || return 1
          break
        fi
        [[ $folder == / || $1 == profile ]] && break
        folder=${folder:h}
      done
      if [[ $1 == profile-status ]]; then
        if [[ -n $choice ]]; then
          print -r -- "$choice (from ${(q)folder})"
        else
          print 'Not set'
        fi
        return 0
      fi
      if [[ -z $choice ]]; then
        if (( ! interactive_call )); then
          print -u2 'No folder profile. Run pi profile or use pi work / pi personal.'
          return 1
        fi
        print -ru2 -- "Pi profile for ${(q)target} and its subfolders:"
        print -u2 '  1  Work\n  2  Personal'
        read -r 'answer?Remember [1/2] (Enter to cancel): ' || return 1
        case ${answer:l} in
          1|w|work) choice=work ;;
          2|p|personal) choice=personal ;;
          *) print -u2 'No profile saved.'; return 1 ;;
        esac
        marker=$base/${target//\//\/d}/profile
        (umask 077; command mkdir -p -- "${marker:h}" &&
          print -r -- "$choice" >| "$marker") || return 1
        [[ $1 == profile ]] && return 0
      fi ;;
  esac

  local directory=$root/agent
  [[ $choice == personal ]] && directory=$root/profiles/personal
  (umask 077; command mkdir -p -- "$directory") || return 1
  [[ -t 0 && -t 1 ]] && print -u2 "Pi · $choice"
  (
    unset PI_CODING_AGENT_SESSION_DIR
    if [[ -f $directory/vertex-project ]]; then
      local project=$(<"$directory/vertex-project")
      if [[ ! $project =~ '^[a-z][a-z0-9-]{4,28}[a-z0-9]$' ]]; then
        print -u2 'Invalid Vertex AI project ID in vertex-project.'
        return 1
      fi
      unset GOOGLE_CLOUD_API_KEY
      export GOOGLE_CLOUD_PROJECT=$project GOOGLE_CLOUD_LOCATION=global
      export GOOGLE_CLOUD_QUOTA_PROJECT=$project
    fi
    PI_CODING_AGENT_DIR=$directory command pi "$@"
  )
}
