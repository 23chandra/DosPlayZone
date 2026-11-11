/* -*- Mode: Java; tab-width: 2; indent-tabs-mode: nil; c-basic-offset: 2 -*- */
/* vim: set shiftwidth=2 tabstop=2 autoindent cindent expandtab: */

'use strict';

/**
 * The URL query parameters.  One or more of the following:
 *
 *    args (gets split from comma-separated list to Array)
 *    gamepad
 *    icc_mcc
 *    icc_mnc
 *    icc_msisdn
 *    jad
 *    jars
 *    logConsole
 *    logLevel
 *    main
 *    midletClassName
 *    network_mcc
 *    network_mnc
 *    platform
 *    autosize
 *    fontSize
 *    language
 *    forceRuntimeCompilation
 *    deferStartup - Number of milliseconds to wait after loading JS sources and before starting the VM.
 *
 * Keep this list up-to-date!
 */

(function() {
  var params = {};

  try {
    var searchParams = new URLSearchParams(location.search);
    searchParams.forEach(function(val, key) {
      params[key] = val;
    });
  } catch (e) {
    location.search.substring(1).split("&").forEach(function (param) {
      var idx = param.indexOf('=');
      if (idx !== -1) {
        var k = decodeURIComponent(param.substring(0, idx).replace(/\+/g, " "));
        var v = decodeURIComponent(param.substring(idx + 1).replace(/\+/g, " "));
        params[k] = v;
      }
    });
  }

  params.args = (params.args || "").split(",");

  if ("midletClassName" in params) {
    params.midletClassName = params.midletClassName.replace(/\//g, '.');
  }

  for (var name in params) {
    config[name] = params[name];
  } 
})();
